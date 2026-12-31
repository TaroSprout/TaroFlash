#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
job.sh sync                          fetch origin and fast-forward local master where it is safe
job.sh start <branch> [<base>]       new worktree on a new branch off <base> (default origin/master); prints its path
job.sh set <worktree> <key> <value>  remember `session` or `record`
job.sh pr <worktree> <url>           add a pull request to the job
job.sh list                          one line per job: worktree, branch, session, record, pull requests
job.sh serve <worktree>              start the dev server, or find the running one; prints its URL
job.sh stop <worktree>               stop the job's dev server
job.sh watch <worktree>              block until a pull request merges or closes; print each one that did
job.sh recorded <worktree> <url>     mark a finished pull request as written to Notion
job.sh close <worktree>              remove the finished job's server, worktree, and branches
job.sh lock <name> <owner> [<secs>]  take the `epic` or `migrations` lock, waiting up to <secs>
job.sh unlock <name> <owner>         give the lock back
USAGE
}

die() { echo "job: $*" >&2; exit 1; }

self="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"

setup() {
  root="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
  [ -n "$root" ] || die "not in a git repository"
  jobs="$(git -C "$root" rev-parse --absolute-git-dir)/jobs"
  mkdir -p "$jobs"
}

enter_job() {
  [ -d "${1:-}" ] || die "no worktree at '${1:-}'"
  tree="$(cd "$1" && pwd -P)"
  state="$(git -C "$tree" rev-parse --absolute-git-dir)/job"
  [ -d "$state" ] || die "$tree is not a job's worktree"
  cd "$root"
}

pr_view() { (cd "$root" && gh pr view "$1" --json "$2" --jq "$3"); }

worktree_paths() { git -C "$root" worktree list --porcelain | sed -n 's/^worktree //p'; }

cmd_sync() {
  git -C "$root" fetch --quiet origin || die "could not fetch origin"
  local holder
  holder="$(git -C "$root" worktree list --porcelain |
    awk '/^worktree /{p=substr($0,10)} $0=="branch refs/heads/master"{print p}')"

  if ! git -C "$root" show-ref --verify --quiet refs/heads/master; then
    echo "master: no local branch"
  elif ! git -C "$root" merge-base --is-ancestor master origin/master; then
    echo "master: left alone, it has commits origin/master lacks"
  elif [ -z "$holder" ]; then
    git -C "$root" fetch --quiet origin master:master
    echo "master: up to date"
  elif [ -n "$(git -C "$holder" status --porcelain --untracked-files=no)" ]; then
    echo "master: left alone, $holder has uncommitted changes"
  elif git -C "$holder" merge --quiet --ff-only origin/master >/dev/null 2>&1; then
    echo "master: up to date"
  else
    echo "master: left alone, $holder has files the update would overwrite"
  fi
}

cmd_start() {
  local branch="${1:-}" base="${2:-origin/master}"
  [ -n "$branch" ] || die "start needs a branch name"
  git -C "$root" fetch --quiet origin || die "could not fetch origin"
  local path="$root/.claude/worktrees/$branch"
  git -C "$root" worktree add --quiet --no-track -b "$branch" "$path" "$base" >&2 ||
    die "could not create $path"
  local dir
  dir="$(git -C "$path" rev-parse --absolute-git-dir)/job"
  mkdir -p "$dir"
  : >"$dir/prs"
  echo "$path"
}

cmd_set() {
  enter_job "${1:-}"
  case "${2:-}" in session | record) ;; *) die "set takes 'session' or 'record'" ;; esac
  printf '%s\n' "${3:?a value}" >"$state/$2"
}

cmd_pr() {
  enter_job "${1:-}"
  local url="${2:?a pull request URL}"
  grep -qF "$url"$'\t' "$state/prs" || printf '%s\topen\n' "$url" >>"$state/prs"
}

cmd_recorded() {
  enter_job "${1:-}"
  local url="${2:?a pull request URL}"
  grep -qF "$url"$'\t' "$state/prs" || die "$url is not one of this job's pull requests"
  awk -F'\t' -v OFS='\t' -v url="$url" '$1==url{$2="recorded"} {print}' "$state/prs" >"$state/prs.new"
  mv "$state/prs.new" "$state/prs"
}

cmd_list() {
  local path dir url mark prs
  while IFS= read -r path; do
    dir="$(git -C "$path" rev-parse --absolute-git-dir 2>/dev/null)/job" || continue
    [ -d "$dir" ] || continue
    prs=""
    while IFS=$'\t' read -r url mark; do
      prs="$prs $url=$(pr_view "$url" state .state 2>/dev/null </dev/null || echo UNKNOWN)/$mark"
    done <"$dir/prs"
    printf '%s\tbranch=%s\tsession=%s\trecord=%s\tprs=%s\n' "$path" \
      "$(git -C "$path" branch --show-current)" \
      "$(cat "$dir/session" 2>/dev/null || echo none)" \
      "$(cat "$dir/record" 2>/dev/null || echo none)" \
      "${prs:- none}"
  done < <(worktree_paths)
}

server_running() {
  [ -s "$state/server" ] || return 1
  IFS=$'\t' read -r server_pid server_port server_started <"$state/server"
  [ -n "$server_started" ] && [ "$(ps -o lstart= -p "$server_pid" 2>/dev/null)" = "$server_started" ]
}

cmd_serve() {
  enter_job "${1:-}"
  if server_running; then
    echo "http://localhost:$server_port"
    return
  fi
  local vp="$tree/node_modules/.bin/vp" log="$state/server.log" port waited pid
  [ -x "$vp" ] || die "run 'vp install' in $tree first"

  for port in $(seq 5180 5229); do
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then continue; fi
    : >"$log"
    cd "$tree"
    VITE_APP_TITLE="$(git branch --show-current)" NO_COLOR=1 nohup perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV or die' \
      "$vp" dev --port "$port" --strictPort >"$log" 2>&1 </dev/null &
    pid=$!
    cd "$root"
    printf '%s\t%s\t%s\n' "$pid" "$port" "$(ps -o lstart= -p "$pid")" >"$state/server"
    for waited in $(seq 120); do
      if grep -q "localhost:$port" "$log"; then
        echo "http://localhost:$port"
        return
      fi
      server_running || break
      sleep 0.5
    done
    if server_running; then
      stop_server
      die "the dev server did not start within a minute; see $log"
    fi
    : >"$state/server"
    grep -qi 'already in use' "$log" || die "the dev server stopped: $(tail -5 "$log")"
  done
  die "no free port between 5180 and 5229"
}

cmd_stop() {
  enter_job "${1:-}"
  stop_server
}

stop_server() {
  server_running || return 0
  kill -TERM -- "-$server_pid" 2>/dev/null || true
  local waited
  for waited in $(seq 20); do
    server_running || break
    sleep 0.25
  done
  if server_running; then kill -KILL -- "-$server_pid" 2>/dev/null || true; fi
  : >"$state/server"
}

cmd_watch() {
  enter_job "${1:-}"
  [ -s "$state/prs" ] || die "this job has no pull request"
  local url mark line finished
  while [ -f "$state/prs" ]; do
    finished=""
    while IFS=$'\t' read -r url mark; do
      [ "$mark" = open ] || continue
      line="$(pr_view "$url" state,mergedAt,url '[.state, .url, .mergedAt // ""] | join(" ")' 2>/dev/null </dev/null)" || continue
      case "$line" in MERGED* | CLOSED*) echo "$line" && finished=yes ;; esac
    done <"$state/prs"
    [ -z "$finished" ] || return 0
    grep -q $'\topen$' "$state/prs" || return 0
    sleep "${JOB_POLL:-60}"
  done
}

lock_owner() { cut -f1 "$jobs/$1.lock" 2>/dev/null || true; }

cmd_close() {
  enter_job "${1:-}"
  [ -s "$state/prs" ] || die "this job has no pull request, so nothing shows its work is finished"
  local url mark view pr_state head oid number heads="" branches="" merged=yes

  while IFS=$'\t' read -r url mark; do
    view="$(pr_view "$url" state,headRefName,headRefOid,number \
      '[.state, .headRefName, .headRefOid, (.number | tostring)] | join(" ")' </dev/null)" ||
      die "could not read $url"
    read -r pr_state head oid number <<<"$view"
    [ "$pr_state" != OPEN ] || die "$url is still open"
    [ "$mark" = recorded ] || die "$url is not written to Notion yet"
    [ "$pr_state" = MERGED ] || merged=no
    git cat-file -e "$oid^{commit}" 2>/dev/null ||
      git fetch --quiet origin "refs/pull/$number/head" </dev/null || die "could not fetch the head of $url"
    heads="$heads $oid"
    branches="$branches $head"
  done <"$state/prs"

  if [ "$merged" = no ] && [ "$(lock_owner migrations)" = "$tree" ]; then
    die "undo this job's unmerged migrations in the local database, then unlock 'migrations'"
  fi

  stop_server

  local dirty branch
  dirty="$(git -C "$tree" status --porcelain)"
  [ -z "$dirty" ] || die "uncommitted work in $tree, nothing removed:"$'\n'"$dirty"

  git fetch --quiet origin || die "could not fetch origin"
  is_saved "$(git -C "$tree" rev-parse HEAD)" "$heads" || die "unpushed commits in $tree, nothing removed"
  branches="$branches $(git -C "$tree" branch --show-current)"
  for branch in $branches; do
    git show-ref --verify --quiet "refs/heads/$branch" || continue
    is_saved "refs/heads/$branch" "$heads" || die "unpushed commits on $branch, nothing removed"
  done

  cmd_sync
  clear_dead_lock
  cmd_unlock migrations "$tree"
  git worktree remove "$tree" || die "git would not remove $tree"
  for branch in $branches; do
    [ "$branch" != master ] || continue
    git show-ref --verify --quiet "refs/heads/$branch" || continue
    git branch --quiet -D "$branch" || echo "kept branch $branch"
  done
  echo "closed $tree"
}

is_saved() {
  local safe
  for safe in origin/master $2; do
    if git merge-base --is-ancestor "$1" "$safe"; then return 0; fi
  done
  return 1
}

clear_dead_lock() {
  local reason pid
  reason="$(git worktree list --porcelain | awk -v p="$tree" \
    '/^worktree /{here=(substr($0,10)==p)} here && /^locked/{print}')"
  pid="$(sed -n 's/.*(pid \([0-9]*\).*/\1/p' <<<"$reason")"
  if [ -n "$pid" ] && ! ps -p "$pid" >/dev/null; then git worktree unlock "$tree"; fi
}

guarded() {
  if command -v lockf >/dev/null; then
    lockf -k -t 30 "$jobs/guard" bash "$self" "$@"
  else
    flock -w 30 "$jobs/guard" bash "$self" "$@"
  fi
}

check_lock_args() {
  case "${1:-}" in epic | migrations) ;; *) die "the locks are 'epic' and 'migrations'" ;; esac
  [ -n "${2:-}" ] || die "a lock needs an owner"
}

cmd_lock() {
  check_lock_args "$@"
  local deadline=$(($(date +%s) + ${3:-0}))
  until guarded _take "$1" "$2"; do
    [ "$(date +%s)" -lt "$deadline" ] || die "$1 is held by $(lock_owner "$1")"
    sleep 3
  done
}

cmd_unlock() {
  check_lock_args "$@"
  guarded _give "$1" "$2"
}

cmd__take() {
  local file="$jobs/$1.lock" owner="" since=0
  if [ -s "$file" ]; then IFS=$'\t' read -r owner since <"$file"; fi
  if [ -n "$owner" ] && [ "$owner" != "$2" ]; then
    case "$1" in
      epic) [ $(($(date +%s) - since)) -gt 1800 ] || return 1 ;;
      migrations) ! worktree_paths | grep -qxF "$owner" || return 1 ;;
    esac
  fi
  printf '%s\t%s\n' "$2" "$(date +%s)" >"$file"
}

cmd__give() {
  [ "$(lock_owner "$1")" = "$2" ] || return 0
  : >"$jobs/$1.lock"
}

main() {
  local command="${1:-}"
  case "$command" in
    sync | start | set | pr | list | serve | stop | watch | recorded | close | lock | unlock | _take | _give) ;;
    *) usage && exit 2 ;;
  esac
  shift
  setup
  "cmd_$command" "$@"
}

main "$@"
exit

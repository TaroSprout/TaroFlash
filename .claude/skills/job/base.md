# Read the base

- **Read the code on `<base>`, never from the working tree**: `git show <base>:<path>`,
  `git grep <pattern> <base>`, and `git ls-tree -r --name-only <base> <dir>`.
- **The working tree stands in for `<base>` only while `git diff --quiet <base>` exits 0.**
- **Write nothing to the repo.**

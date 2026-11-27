drop policy "members can view their own inventory" on "public"."member_inventory";

drop policy "members can view their own earned rewards" on "public"."member_rewards";

drop policy "members can view their own tallies" on "public"."member_tallies";

drop policy "metrics readable by authenticated users" on "public"."reward_metrics";

drop policy "active milestones readable by authenticated users" on "public"."reward_milestones";

drop policy "active rules readable by authenticated users" on "public"."reward_rules";

alter table "public"."member_inventory" drop constraint "member_inventory_member_id_fkey";

alter table "public"."member_inventory" drop constraint "member_inventory_member_id_unlock_key_key";

alter table "public"."member_inventory" drop constraint "member_inventory_member_reward_id_fkey";

alter table "public"."member_rewards" drop constraint "member_rewards_grant_target_chk";

alter table "public"."member_rewards" drop constraint "member_rewards_member_id_fkey";

alter table "public"."member_rewards" drop constraint "member_rewards_member_id_reward_milestone_id_key";

alter table "public"."member_rewards" drop constraint "member_rewards_reward_milestone_id_fkey";

alter table "public"."member_rewards" drop constraint "member_rewards_reward_rule_id_fkey";

alter table "public"."member_tallies" drop constraint "member_tallies_member_id_fkey";

alter table "public"."member_tallies" drop constraint "member_tallies_metric_fkey";

alter table "public"."paperclip_ledger" drop constraint "paperclip_ledger_member_reward_id_fkey";

alter table "public"."reward_milestones" drop constraint "reward_milestones_metric_fkey";

alter table "public"."reward_milestones" drop constraint "reward_milestones_metric_threshold_key";

alter table "public"."reward_rules" drop constraint "reward_rules_key_key";

drop function if exists "public"."apply_reward"(p_member uuid, p_rewards jsonb, p_member_reward bigint);

drop function if exists "public"."record_progress"(p_member uuid, p_metric text, p_delta bigint);

alter table "public"."member_inventory" drop constraint "member_inventory_pkey";

alter table "public"."member_rewards" drop constraint "member_rewards_pkey";

alter table "public"."member_tallies" drop constraint "member_tallies_pkey";

alter table "public"."reward_metrics" drop constraint "reward_metrics_pkey";

alter table "public"."reward_milestones" drop constraint "reward_milestones_pkey";

alter table "public"."reward_rules" drop constraint "reward_rules_pkey";

drop index if exists "public"."member_inventory_member_id_idx";

drop index if exists "public"."member_inventory_member_id_unlock_key_key";

drop index if exists "public"."member_inventory_pkey";

drop index if exists "public"."member_rewards_member_id_idx";

drop index if exists "public"."member_rewards_member_id_reward_milestone_id_key";

drop index if exists "public"."member_rewards_member_rule_occasion_key";

drop index if exists "public"."member_rewards_pkey";

drop index if exists "public"."member_tallies_pkey";

drop index if exists "public"."reward_metrics_pkey";

drop index if exists "public"."reward_milestones_metric_threshold_key";

drop index if exists "public"."reward_milestones_pkey";

drop index if exists "public"."reward_rules_key_key";

drop index if exists "public"."reward_rules_pkey";

drop table "public"."member_inventory";

drop table "public"."member_rewards";

drop table "public"."member_tallies";

drop table "public"."reward_metrics";

drop table "public"."reward_milestones";

drop table "public"."reward_rules";

alter table "public"."paperclip_ledger" drop column "member_reward_id";

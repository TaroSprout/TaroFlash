revoke delete on table "public"."loadouts" from "anon";

revoke insert on table "public"."loadouts" from "anon";

revoke select on table "public"."loadouts" from "anon";

revoke update on table "public"."loadouts" from "anon";

revoke delete on table "public"."loadouts" from "authenticated";

revoke insert on table "public"."loadouts" from "authenticated";

revoke update on table "public"."loadouts" from "authenticated";



revoke references, trigger, truncate on table "public"."loadouts" from "anon";

revoke references, trigger, truncate on table "public"."loadouts" from "authenticated";

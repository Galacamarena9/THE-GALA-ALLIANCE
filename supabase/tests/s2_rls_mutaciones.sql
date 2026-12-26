-- S2-17 · foto de permisos: políticas, funciones SECURITY DEFINER, permisos por tabla y rol, triggers y roles de la API.
-- GENERADO con foto_permisos.py y PostgreSQL 19: no editar a mano. Migraciones: árbol 496f5a9bf5076657c8c2ba5c6587918e2d53f260
-- (compruébalo con: git rev-parse HEAD:supabase/migrations).
-- Motivo de esta versión: migraciones 20270107000100 a 000500 de main (protección de menores) y foto con dueños, triggers y roles
-- Si falla, alguien cambió un permiso. Si es a propósito, regenera con --aceptar "<motivo>" y revisa aquí cada línea que cambie.
do $s2$
declare
  esperado text[] := string_to_array(btrim(replace($foto$
funcion public.accept_family_invitation(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.accept_organization_invitation(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.accept_roster_invitation(p_token text, p_shares_progress boolean) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.active_guardians_with(p_athlete uuid, p_capability text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.admin_agency_metrics(p_days integer) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_agency_trial_extend(p_org uuid, p_days integer, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_ai_stats() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_approve(p_approval uuid, p_approve boolean) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_confirm_org_review(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_event_counts(p_days integer) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_global_overview(p_from date, p_to date, p_country text, p_sport text, p_role text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_institution_quality() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_jobs() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_liquidity() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_marketplace_metrics(p_days integer) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_metrics(p_days integer) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_platform_health() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_read_thread(p_request uuid, p_report uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_request(p_action text, p_payload jsonb, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_revenue_overview(p_from date, p_to date) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_search(p_query text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_set_user_suspension(p_user uuid, p_suspend boolean, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.admin_user_lookup(p_query text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_can_read_notes(p_agency uuid, p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_can_write(p_agency uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_founder_status() · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.agency_has_active_representation(p_agency uuid, p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.agency_has_relationship(p_agency uuid, p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_invite_claim(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_invite_create(p_agency uuid, p_name text, p_email text, p_sport text, p_year integer) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_invite_preview(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.agency_invite_reissue(p_id uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_invite_revoke(p_id uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_manages(p_agency uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_may_message(p_org uuid, p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_outreach_interest() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_plan_features(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.agency_plan_status(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agency_plan_usage(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.agency_trial_ends_at(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.agent_can(p_athlete uuid, p_permission text, p_sport text, p_country text, p_category text, p_opportunity uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agent_can_via(p_agency uuid, p_athlete uuid, p_permission text, p_sport text, p_country text, p_category text, p_opportunity uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.agent_discovery_athlete(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.ai_history_off() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.alert_new_message() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.alert_opportunity_match() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.alert_profile_view() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.application_org(p_application uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.application_org_decide(p_application uuid, p_decision text, p_message text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.application_set_tenant() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.athlete_age(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.athlete_block_fields(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.athlete_block_fields_many(p_athletes uuid[]) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.athlete_blocks_org(p_athlete uuid, p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.athlete_field_allows(p_athlete uuid, p_group text, p_purpose text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.athlete_first_name(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.attendance_record(p_registration uuid, p_status text, p_check_in timestamp with time zone) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.audit(p_action text, p_entity text, p_entity_id uuid, p_org uuid, p_details jsonb, p_reason text, p_class text, p_program uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.audit_agent_representation() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.audit_automation_settings() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.audit_campaign_status() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.audit_family_link() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.audit_opportunity_status() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.audit_organization_verification() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.auto_protect_on_report() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.auto_publish_opportunity() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.auto_verify_organization() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_agency_admin(p_agency uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.automation_agency_enabled(p_agency uuid, p_rule text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_agents(p_athlete uuid, p_permission text, p_rule text, p_sport text, p_opportunity uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_deliver(p_run bigint, p_rule text, p_object uuid, p_window text, p_user uuid, p_kind text, p_title text, p_body text, p_link text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_guardians(p_athlete uuid, p_scope text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_passport_missing(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_rule_deadlines(p_run bigint) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_rule_documents(p_run bigint) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_rule_offer_recorded(p_run bigint) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_rule_passport(p_run bigint) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_run() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.automation_user_can(p_user uuid, p_actor text, p_athlete uuid, p_scope text, p_agency uuid, p_sport text, p_opportunity uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.billing_account_ensure(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.billing_apply_event(p_event jsonb) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.billing_set_customer(p_account uuid, p_customer text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.break_glass_open(p_subject uuid, p_reason text, p_hours integer, p_case uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.break_glass_review(p_grant uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.campaign_deliverable_review(p_deliverable uuid, p_approve boolean, p_feedback text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.campaign_deliverable_submit(p_deliverable uuid, p_url text, p_note text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.campaign_offer_respond(p_offer uuid, p_accept boolean, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.campaign_offer_send(p_application uuid, p_components jsonb, p_deliverables jsonb, p_usage_months integer, p_usage_channels text[], p_paid_media boolean, p_exclusivity_category text, p_exclusivity_days integer, p_expires_days integer, p_terms text, p_compensation_unknown boolean, p_usage_territory text, p_starts_on date, p_ends_on date) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.campaign_offer_withdraw(p_offer uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.campaign_offers_expire_due() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.campaign_org(p_campaign uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.campaign_payment_update(p_offer uuid, p_status text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.can_discover_athlete(p_org uuid, p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.can_edit_shortlist(p_list uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.can_manage_recruiting_links(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.can_see_billing_account(p_account uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.can_see_campaign_offer(p_offer uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.can_see_representation(p_rep uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.can_see_shortlist(p_list uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.can_view_athlete(p_athlete uuid, p_block text) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.candidate_from_application() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.case_access(p_agency uuid, p_athlete uuid, p_write boolean, p_sport text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.case_access_by_id(p_case uuid, p_write boolean) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.case_outreach_allowed(p_case uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.case_outreach_create(p_case uuid, p_contact uuid, p_email text, p_subject text, p_body text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.case_outreach_list(p_case uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.case_outreach_mark(p_id uuid, p_status text, p_note text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.checkout_plan(p_code text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.club_roster_summary(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.club_verify_statistic(p_stat uuid, p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.confirm_opportunity_open(p_opportunity uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.consent_granted(p_athlete uuid, p_purpose text, p_target_type text, p_target uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.consent_record(p_athlete uuid, p_purpose text, p_target_type text, p_target uuid, p_organization uuid, p_granted boolean, p_policy_version text, p_expires_at timestamp with time zone) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.consume_ai_request() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.consume_usage(p_feature text, p_amount integer, p_org uuid, p_period text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.contact_flag_discomfort(p_request uuid, p_note text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.contact_mark_read(p_request uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.contact_thread_frozen(p_request uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.content_report_decide(p_report uuid, p_status text, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.content_report_history() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.content_report_involves_minor(p_entity_type text, p_entity_id uuid, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.content_report_note(p_report uuid, p_kind text, p_body text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.create_payment_requirements(p_registration uuid, p_enrollment uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.credential_submit(p_credential uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.delete_my_account(p_confirm text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.discover_athlete_ids(p_org uuid, p_filters jsonb, p_page integer, p_page_size integer) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.discovery_consume() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.document_open(p_document uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.effective_features(p_user uuid, p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.email_verification_confirm(p_id uuid, p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.email_verification_issue(p_id uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.email_verification_start(p_org uuid, p_email text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.end_assignments_on_member_exit() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.enforce_flag() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.enforce_flag_rpc() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.enforce_publishing() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.enforce_safety() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.enrollment_org_action(p_enrollment uuid, p_action text, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.enrollment_respond(p_enrollment uuid, p_action text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.ensure_my_profile() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.expire_family_invitations() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.expire_info_grants() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.expire_professional_credentials() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.expire_stale_opportunities() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.family_link_admin_verify(p_link uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.family_link_lapsed(p_athlete uuid, p_minor_link boolean, p_last_reviewed timestamp with time zone) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.family_link_notify_change() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.family_link_restrict(p_link uuid, p_restrict boolean, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.family_link_review(p_link uuid, p_keep boolean) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.family_notify_application_status() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.family_notify_lapsed_access() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.family_notify_offer() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.family_open_majority_reviews() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.family_review_due_at(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.feature_limit(p_feature text, p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.flag_enabled(p_key text) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.flag_set(p_key text, p_enabled boolean, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.get_recruiting_card(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.guard_academic_sources() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_academy_attempt() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_adult_roles() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_agency_contact_authority() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_ai_conversation() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_ai_message() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_application() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_application_participation() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_assignment() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_athlete_update() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_athlete_videos() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_brand_campaign() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_campaign_application() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_club_recommendation() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_club_roster() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_contact_frozen() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_contact_message() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_contact_request() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_contact_request_reviewed_org() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_content_report() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_document_grant() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_event_details() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_guardian_adult() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_guardian_consent() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_guardian_contact_approval() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_info_request() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_institution() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_institution_claim() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_institution_program() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_member_teams() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_minor_guardian_change() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_minor_org_reviewed() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_minor_visibility() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_news_post() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_opportunity_publishable() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_opportunity_question() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_opportunity_specialization() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_opportunity_status() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_org_candidate() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_org_domain() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_org_duplicate() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_org_institution() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_org_member() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_org_task() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_org_verification() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_outreach_contact() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_plan_athletes() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_plan_seats() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_recruiting_case() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_recruiting_link() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_saved_item() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_saved_search() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_service_request() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guard_shortlist_access() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guardian_attest(p_link uuid, p_version text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.guardian_auto_checks(p_link uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guardian_can_view_resource(p_athlete uuid, p_resource text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.guardian_decision_ok(p_parent uuid, p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guardian_has_scope(p_athlete uuid, p_scope text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.guardian_requirement_satisfied(p_athlete uuid, p_purpose text, p_target_type text, p_target uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.guardian_review(p_link uuid, p_approve boolean, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.guardian_review_queue() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.guardian_sets_family_budget(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.guardian_verification_state(p_link uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.handle_new_organization() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.handle_new_user() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.has_admin_role(p_role text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.has_block_with(p_other uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.has_break_glass(p_subject uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.has_connection_with_athlete(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.has_family_link(p_athlete uuid, p_capability text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.has_plan(p_user uuid, p_plan text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.has_role(p_role app_role) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.invitation_respond(p_invitation uuid, p_action text, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_active_agent_for(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_active_guardian(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_admin() · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.is_blocked_by_athlete(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_blocked_by_user(p_target uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_club_admin(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_club_admin_org_verified(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.is_contact_participant(p_request uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_guardian_of(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_listed_adult_profile(p_id uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_minor(p_user uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.is_minor_guardian_of(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_org_member(p_org uuid, p_admin_only boolean) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.is_restricted(p_user uuid, p_org uuid, p_scope text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_reviewed_recruiter() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.is_verified_recruiter() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.limit_athlete_offers() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.limit_reports() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.limit_support_cases() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.log_ai_event(p_id uuid, p_intent text, p_mode text, p_outcome text, p_provider text, p_model text, p_input integer, p_output integer, p_tools integer, p_latency integer, p_page text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.log_application_status() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.log_document_access(p_request uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.log_event(p_event text, p_props jsonb, p_dedupe text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.log_export(p_kind text, p_rows integer, p_org uuid, p_entity_id uuid, p_purpose text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.log_opportunity_status() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.log_org_note() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.log_recruiting_case_stage() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.log_shortlist_member() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.minor_contact_mode(p_athlete uuid, p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.minor_has_active_family(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.moderation_act(p_action text, p_reason text, p_subject_user uuid, p_subject_org uuid, p_scopes text[], p_days integer, p_case uuid, p_report uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.moderation_appeal(p_action uuid, p_body text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.moderation_appeal_decide(p_appeal uuid, p_overturn boolean, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.moderation_queue(p_open_only boolean, p_limit integer) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.moderation_revert(p_action uuid, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.my_referral_attribution() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.my_referral_code() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.my_referral_count() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.ncaa_contact_closed(p_org uuid, p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.notify(p_user uuid, p_kind text, p_title text, p_body text, p_link text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.notify_application_status() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.notify_case_athlete() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.notify_contact_request() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.notify_minor_threads(p_athlete uuid, p_paused boolean) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.notify_org_expiring() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.notify_org_verification() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.notify_pipeline_tasks() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.notify_saved_institution_followers() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.notify_upcoming_deadlines() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.on_consent_recorded() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.on_org_member_changed() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.on_org_member_removed() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.opportunity_confirmed_count(p_opp uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.opportunity_is_public(p_opportunity uuid) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.opportunity_publish_gaps(p_opp uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.opportunity_visible_confirmed_count(p_opp uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.org_can(p_org uuid, p_cap text, p_program uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.org_can_opp(p_opportunity uuid, p_cap text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.org_can_scope(p_org uuid, p_cap text, p_program uuid, p_team uuid) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.org_domain_matches(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.org_has_document_grant(p_document uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.org_log(p_org uuid, p_athlete uuid, p_kind text, p_detail jsonb) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.org_may_act_on_minor(p_org uuid, p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.org_may_handle_athlete(p_org uuid, p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.org_record_offer(p_candidate uuid, p_annual_cost integer, p_aid integer, p_renewable text, p_in_writing boolean, p_deadline date, p_type text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.org_reinstate_member(p_org uuid, p_user uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.org_staff_notify(p_org uuid, p_kind text, p_title text, p_body text, p_link text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.org_suspend_member(p_org uuid, p_user uuid, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.org_transfer_ownership(p_org uuid, p_user uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.organization_is_public(p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.outcome_record(p_registration uuid, p_outcome text, p_internal_note text, p_athlete_message text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.outreach_issue_invite(p_id uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.outreach_preview(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.outreach_respond(p_token text, p_answer text) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.outreach_revert_invite(p_id uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.participation_actor(p_athlete uuid, p_agency uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.participation_notify(p_athlete uuid, p_opp uuid, p_kind text, p_title text, p_body text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.passport_view_stats(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.person_first_name(p_user uuid, p_fallback text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.pipeline_from_application() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.pipeline_from_offer() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.pipeline_log_process() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.preview_family_invitation(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.preview_organization_invitation(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.preview_roster_invitation(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.program_in_org(p_program uuid, p_org uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.rate_limit_hit(p_bucket text, p_max integer, p_window interval) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.rate_limit_prune() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.record_membership_exit() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.record_passport_view(p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.referral_claim(p_code text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.refresh_program_cache() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.registration_became_registered(p_reg uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.registration_open_check(p_opp uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.release_seat_on_member_exit() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.representation_activate(p_id uuid) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.representation_add_agreement(p_id uuid, p_document uuid, p_from date, p_until date) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_assign(p_id uuid, p_user uuid, p_role text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_attest_fees(p_representation uuid, p_version text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_conflict_resolve(p_conflict uuid, p_resolution text, p_activate uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_covers(p_rep uuid, p_sport text, p_country text, p_category text, p_opportunity uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_effective(p_rep uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_end(p_id uuid, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_expire_due() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.representation_guardian_decide(p_id uuid, p_approve boolean) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_invite(p_agency uuid, p_athlete uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_renew(p_id uuid, p_end date) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_request(p_agency uuid, p_athlete uuid, p_type text, p_sports text[], p_territories text[], p_categories text[], p_permissions text[], p_end date, p_start date, p_opportunity uuid, p_message text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_respond(p_id uuid, p_accept boolean) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_set_permissions(p_id uuid, p_permissions text[]) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_suspend(p_id uuid, p_suspend boolean, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.representation_unassign(p_assignment uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.requires_guardian_consent(p_athlete uuid, p_action text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.respond_info_request(p_id uuid, p_share boolean, p_document uuid, p_until date) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.run_retention() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.safety_case_note(p_case uuid, p_kind text, p_body text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.safety_case_open(p_title text, p_category text, p_priority text, p_subject_user uuid, p_subject_org uuid, p_reports uuid[]) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.safety_case_set_status(p_case uuid, p_status text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.seat_assign(p_subscription uuid, p_user uuid, p_assign boolean) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.shortlist_promote(p_list uuid, p_athlete uuid, p_need uuid, p_opportunity uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.shortlist_role(p_list uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.stamp_institution_athletics() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.start_recruiting_from_trial(p_registration uuid, p_need uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.support_case_escalate(p_case uuid, p_reason text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.support_case_reply(p_case uuid, p_body text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.support_case_set_priority(p_case uuid, p_priority text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.support_case_update(p_case uuid, p_status text, p_note text, p_public boolean) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.sync_credential_decision() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.sync_institution_sports() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.sync_program_access() · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.team_in_org(p_team uuid, p_org uuid, p_program uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.trial_actor(p_athlete uuid, p_agency uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.trial_log(p_reg uuid, p_actor text, p_from text, p_to text, p_detail text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.trial_notify(p_reg uuid, p_kind text, p_title text, p_body text) · SECURITY DEFINER · dueño postgres · ejecuta: nadie
funcion public.trial_org_action(p_registration uuid, p_action text, p_outcome text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.trial_org_invite(p_opportunity uuid, p_athlete uuid, p_source text, p_shortlist uuid, p_message text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.trial_register(p_opportunity uuid, p_athlete uuid, p_agency uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.trial_respond(p_registration uuid, p_action text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.verification_decide(p_request uuid, p_decision text, p_reason text, p_role org_member_role, p_restrictions text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.verification_submit(p_type text, p_org uuid, p_program uuid, p_declared_role text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.verification_summary(p_org uuid, p_user uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.verified_credentials(p_user uuid) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.viewer_is_minor(p_user uuid) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.waitlist_admin_counts() · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.waitlist_confirm(p_token text, p_analytics boolean) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.waitlist_guide_access(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.waitlist_issue_tokens(p_lead uuid) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.waitlist_mark_email(p_lead uuid, p_status text) · SECURITY DEFINER · dueño postgres · ejecuta: authenticated
funcion public.waitlist_submit(p_email text, p_full_name text, p_agency text, p_country text, p_athletes text, p_sports text[], p_locale text, p_consent boolean, p_consent_version text, p_ip_hash text, p_analytics boolean) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.waitlist_token_status(p_token text, p_purpose text) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
funcion public.waitlist_unsubscribe(p_token text) · SECURITY DEFINER · dueño postgres · ejecuta: anon, authenticated
politica public.academy_attempts «academy_attempts_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.academy_attempts «academy_attempts_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR has_family_link(user_id, 'view_profile'::text)) · CHECK -
politica public.academy_program_details «academy_program_details_delete» · DELETE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = academy_program_details.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id)))) · CHECK -
politica public.academy_program_details «academy_program_details_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = academy_program_details.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id))))
politica public.academy_program_details «academy_program_details_select» · SELECT · PERMISSIVE · anon,authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE (o.id = academy_program_details.opportunity_id))) · CHECK -
politica public.academy_program_details «academy_program_details_update» · UPDATE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = academy_program_details.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id)))) · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = academy_program_details.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id))))
politica public.academy_progress «academy_progress_delete» · DELETE · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.academy_progress «academy_progress_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.academy_progress «academy_progress_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR has_family_link(user_id, 'view_profile'::text)) · CHECK -
politica public.admin_approvals «admin_approvals_select» · SELECT · PERMISSIVE · authenticated · USING (has_admin_role('finance'::text) OR has_admin_role('super_admin'::text)) · CHECK -
politica public.admin_roles «admin_roles_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.age_categories «age_categories_admin» · ALL · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.age_categories «age_categories_read» · SELECT · PERMISSIVE · anon,authenticated · USING true · CHECK -
politica public.agency_athlete_invites «agency_invites_select» · SELECT · PERMISSIVE · authenticated · USING (is_org_member(agency_id) OR is_admin()) · CHECK -
politica public.agency_athlete_notes «agency_notes_delete» · DELETE · PERMISSIVE · authenticated · USING ((author_id = ( SELECT auth.uid() AS uid)) AND is_org_member(agency_id)) · CHECK -
politica public.agency_athlete_notes «agency_notes_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((author_id = ( SELECT auth.uid() AS uid)) AND has_role('agent'::app_role) AND is_org_member(agency_id) AND agency_has_relationship(agency_id, athlete_id))
politica public.agency_athlete_notes «agency_notes_select» · SELECT · PERMISSIVE · authenticated · USING (is_org_member(agency_id) AND agency_can_read_notes(agency_id, athlete_id)) · CHECK -
politica public.agency_athlete_notes «agency_notes_update» · UPDATE · PERMISSIVE · authenticated · USING ((author_id = ( SELECT auth.uid() AS uid)) AND is_org_member(agency_id)) · CHECK ((author_id = ( SELECT auth.uid() AS uid)) AND is_org_member(agency_id))
politica public.agency_contacts «agency_contacts_delete» · DELETE · PERMISSIVE · authenticated · USING agency_can_write(agency_id) · CHECK -
politica public.agency_contacts «agency_contacts_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK agency_can_write(agency_id)
politica public.agency_contacts «agency_contacts_select» · SELECT · PERMISSIVE · authenticated · USING is_org_member(agency_id) · CHECK -
politica public.agency_contacts «agency_contacts_update» · UPDATE · PERMISSIVE · authenticated · USING agency_can_write(agency_id) · CHECK agency_can_write(agency_id)
politica public.agency_trials «agency_trials_select» · SELECT · PERMISSIVE · authenticated · USING (is_org_member(organization_id) OR is_admin()) · CHECK -
politica public.agent_representations «rep_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_org_member(agency_id) OR is_admin() OR is_minor_guardian_of(athlete_id)) · CHECK -
politica public.agent_representations «rep_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_org_member(agency_id)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_org_member(agency_id))
politica public.ai_conversations «ai_conv_own» · ALL · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.ai_events «ai_events_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.ai_feedback «ai_feedback_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1 FROM ai_events e WHERE ((e.id = ai_feedback.request_id) AND (e.user_id = ( SELECT auth.uid() AS uid))))))
politica public.ai_feedback «ai_feedback_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.ai_feedback «ai_feedback_update» · UPDATE · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.ai_messages «ai_msg_delete» · DELETE · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.ai_messages «ai_msg_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1 FROM ai_conversations c WHERE ((c.id = ai_messages.conversation_id) AND (c.user_id = ( SELECT auth.uid() AS uid))))) AND (EXISTS ( SELECT 1 FROM ai_preferences p WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND p.save_history))))
politica public.ai_messages «ai_msg_select» · SELECT · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.ai_preferences «ai_prefs_own» · ALL · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.ai_usage «ai_usage_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.application_notes «notes_org_only» · ALL · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM applications a WHERE ((a.id = application_notes.application_id) AND org_can_opp(a.opportunity_id, 'notes'::text)))) · CHECK (EXISTS ( SELECT 1 FROM applications a WHERE ((a.id = application_notes.application_id) AND org_can_opp(a.opportunity_id, 'notes'::text))))
politica public.application_status_history «history_select» · SELECT · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM applications a WHERE (a.id = application_status_history.application_id))) · CHECK -
politica public.applications «apps_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) AND has_role('athlete'::app_role))
politica public.applications «apps_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_applications'::text) OR org_can_opp(opportunity_id, 'candidates'::text) OR is_admin()) · CHECK -
politica public.applications «apps_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR org_can_opp(opportunity_id, 'pipeline'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR org_can_opp(opportunity_id, 'pipeline'::text))
politica public.athlete_academics «academics_select» · SELECT · PERMISSIVE · authenticated · USING can_view_athlete(athlete_id, 'academics'::text) · CHECK -
politica public.athlete_academics «academics_write» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))
politica public.athlete_achievements «achievements_select» · SELECT · PERMISSIVE · anon,authenticated · USING can_view_athlete(athlete_id, CASE WHEN (kind = 'academic'::text) THEN 'academics'::text ELSE 'sport'::text END) · CHECK -
politica public.athlete_achievements «achievements_write» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) AND (source = 'self_reported'::data_source)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) AND (source = 'self_reported'::data_source))
politica public.athlete_career «career_select» · SELECT · PERMISSIVE · anon,authenticated · USING can_view_athlete(athlete_id, 'sport'::text) · CHECK -
politica public.athlete_career «career_write» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))
politica public.athlete_discovery_settings «ads_own» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))
politica public.athlete_documents «docs_delete» · DELETE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK -
politica public.athlete_documents «docs_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))
politica public.athlete_documents «docs_select_break_glass» · SELECT · PERMISSIVE · authenticated · USING has_break_glass(athlete_id) · CHECK -
politica public.athlete_documents «docs_select_org_grant» · SELECT · PERMISSIVE · authenticated · USING org_has_document_grant(id) · CHECK -
politica public.athlete_documents «docs_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_documents'::text)) · CHECK -
politica public.athlete_documents «docs_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))
politica public.athlete_finances «athlete_or_guardian_view_family_budget» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR guardian_has_scope(athlete_id, 'athlete.family_budget.view'::text) OR is_admin()) · CHECK -
politica public.athlete_finances «finances_delete» · DELETE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR guardian_sets_family_budget(athlete_id)) · CHECK -
politica public.athlete_finances «finances_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR guardian_sets_family_budget(athlete_id))
politica public.athlete_finances «finances_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR guardian_sets_family_budget(athlete_id)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR guardian_sets_family_budget(athlete_id))
politica public.athlete_goals «goals_select» · SELECT · PERMISSIVE · authenticated · USING can_view_athlete(athlete_id, 'goals'::text) · CHECK -
politica public.athlete_goals «goals_write» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))
politica public.athlete_languages «languages_select» · SELECT · PERMISSIVE · anon,authenticated · USING can_view_athlete(athlete_id, 'profile'::text) · CHECK -
politica public.athlete_languages «languages_write» · ALL · PERMISSIVE · authenticated · USING (athlete_id = ( SELECT auth.uid() AS uid)) · CHECK (athlete_id = ( SELECT auth.uid() AS uid))
politica public.athlete_links «alinks_admin» · UPDATE · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.athlete_links «alinks_delete» · DELETE · PERMISSIVE · authenticated · USING (athlete_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.athlete_links «alinks_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) AND (NOT verified) AND (verified_by IS NULL) AND (verified_at IS NULL))
politica public.athlete_links «alinks_read» · SELECT · PERMISSIVE · anon,authenticated · USING can_view_athlete(athlete_id, 'profile'::text) · CHECK -
politica public.athlete_offers «athlete_or_guardian_view_offers» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR guardian_has_scope(athlete_id, 'athlete.offers.view'::text)) · CHECK -
politica public.athlete_offers «offers_delete» · DELETE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.offers.view'::text))) · CHECK -
politica public.athlete_offers «offers_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.offers.view'::text)))
politica public.athlete_offers «offers_select_agent» · SELECT · PERMISSIVE · authenticated · USING agent_can(athlete_id, 'offers.view'::text) · CHECK -
politica public.athlete_offers «offers_select_org» · SELECT · PERMISSIVE · authenticated · USING ((source = 'organization'::text) AND (EXISTS ( SELECT 1 FROM (org_candidates c JOIN organizations o ON ((o.id = c.organization_id))) WHERE ((c.athlete_id = athlete_offers.athlete_id) AND (NOT (o.institution_id IS DISTINCT FROM athlete_offers.institution_id)) AND (o.name = athlete_offers.university_name) AND org_can(c.organization_id, 'offers'::text))))) · CHECK -
politica public.athlete_offers «offers_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.offers.view'::text))) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.offers.view'::text)))
politica public.athlete_profiles «athlete_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((user_id = ( SELECT auth.uid() AS uid)) AND has_role('athlete'::app_role))
politica public.athlete_profiles «athlete_select» · SELECT · PERMISSIVE · anon,authenticated · USING can_view_athlete(user_id, 'profile'::text) · CHECK -
politica public.athlete_profiles «athlete_update» · UPDATE · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR has_family_link(user_id, 'edit_profile'::text)) · CHECK ((user_id = ( SELECT auth.uid() AS uid)) OR has_family_link(user_id, 'edit_profile'::text))
politica public.athlete_statistics «stats_admin» · ALL · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.athlete_statistics «stats_select» · SELECT · PERMISSIVE · anon,authenticated · USING can_view_athlete(athlete_id, 'stats'::text) · CHECK -
politica public.athlete_statistics «stats_write» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) AND (source = 'self_reported'::data_source)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) AND (source = 'self_reported'::data_source))
politica public.athlete_task_state «task_state_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_profile'::text)) · CHECK -
politica public.athlete_task_state «task_state_write» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))
politica public.athlete_updates «athlete_updates_delete» · DELETE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.athlete_updates «athlete_updates_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (athlete_id = ( SELECT auth.uid() AS uid))
politica public.athlete_updates «athlete_updates_select» · SELECT · PERMISSIVE · anon,authenticated · USING ((expires_at > now()) AND can_view_athlete(athlete_id, 'profile'::text)) · CHECK -
politica public.athlete_videos «videos_select» · SELECT · PERMISSIVE · anon,authenticated · USING can_view_athlete(athlete_id, 'videos'::text) · CHECK -
politica public.athlete_videos «videos_write» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))
politica public.audit_logs «audit_admin_read» · SELECT · PERMISSIVE · authenticated · USING is_admin() · CHECK -
politica public.audit_logs «audit_org_select» · SELECT · PERMISSIVE · authenticated · USING ((organization_id IS NOT NULL) AND org_can(organization_id, 'audit'::text)) · CHECK -
politica public.automation_dispatches «automation_dispatches_admin_select» · SELECT · PERMISSIVE · authenticated · USING is_admin() · CHECK -
politica public.automation_runs «automation_runs_admin_select» · SELECT · PERMISSIVE · authenticated · USING is_admin() · CHECK -
politica public.automation_settings «automation_settings_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK automation_agency_admin(agency_id)
politica public.automation_settings «automation_settings_select» · SELECT · PERMISSIVE · authenticated · USING (is_org_member(agency_id) OR is_admin()) · CHECK -
politica public.automation_settings «automation_settings_update» · UPDATE · PERMISSIVE · authenticated · USING automation_agency_admin(agency_id) · CHECK automation_agency_admin(agency_id)
politica public.billing_accounts «billing_accounts_select» · SELECT · PERMISSIVE · authenticated · USING can_see_billing_account(id) · CHECK -
politica public.billing_ledger «ledger_select» · SELECT · PERMISSIVE · authenticated · USING can_see_billing_account(billing_account_id) · CHECK -
politica public.brand_application_notes «brand_notes_delete» · DELETE · PERMISSIVE · authenticated · USING ((author_id = ( SELECT auth.uid() AS uid)) AND is_org_member(brand_org_id)) · CHECK -
politica public.brand_application_notes «brand_notes_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((author_id = ( SELECT auth.uid() AS uid)) AND is_org_member(brand_org_id) AND (EXISTS ( SELECT 1 FROM (campaign_applications a JOIN brand_campaigns c ON ((c.id = a.campaign_id))) WHERE ((a.id = brand_application_notes.application_id) AND (c.brand_org_id = brand_application_notes.brand_org_id)))))
politica public.brand_application_notes «brand_notes_select» · SELECT · PERMISSIVE · authenticated · USING is_org_member(brand_org_id) · CHECK -
politica public.brand_campaigns «campaigns_delete» · DELETE · PERMISSIVE · authenticated · USING (is_org_member(brand_org_id) AND (status = ANY (ARRAY['draft'::text, 'rejected'::text]))) · CHECK -
politica public.brand_campaigns «campaigns_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((created_by = ( SELECT auth.uid() AS uid)) AND has_role('brand'::app_role) AND is_org_member(brand_org_id) AND (EXISTS ( SELECT 1 FROM organizations o WHERE ((o.id = brand_campaigns.brand_org_id) AND (o.type = 'brand'::org_type)))))
politica public.brand_campaigns «campaigns_select» · SELECT · PERMISSIVE · authenticated · USING ((status = 'published'::text) OR is_org_member(brand_org_id) OR is_admin()) · CHECK -
politica public.brand_campaigns «campaigns_update» · UPDATE · PERMISSIVE · authenticated · USING (is_org_member(brand_org_id) OR is_admin()) · CHECK (is_org_member(brand_org_id) OR is_admin())
politica public.break_glass_grants «break_glass_select» · SELECT · PERMISSIVE · authenticated · USING ((admin_id = ( SELECT auth.uid() AS uid)) OR has_admin_role('super_admin'::text)) · CHECK -
politica public.campaign_applications «capps_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) AND has_role('athlete'::app_role))
politica public.campaign_applications «capps_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_org_member(campaign_org(campaign_id)) OR is_admin()) · CHECK -
politica public.campaign_applications «capps_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_org_member(campaign_org(campaign_id))) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_org_member(campaign_org(campaign_id)))
politica public.campaign_deliverable_submissions «submissions_select» · SELECT · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM campaign_deliverables d WHERE ((d.id = campaign_deliverable_submissions.deliverable_id) AND can_see_campaign_offer(d.offer_id)))) · CHECK -
politica public.campaign_deliverables «deliverables_select» · SELECT · PERMISSIVE · authenticated · USING can_see_campaign_offer(offer_id) · CHECK -
politica public.campaign_offer_components «offer_components_select» · SELECT · PERMISSIVE · authenticated · USING can_see_campaign_offer(offer_id) · CHECK -
politica public.campaign_offers «campaign_offers_select» · SELECT · PERMISSIVE · authenticated · USING can_see_campaign_offer(id) · CHECK -
politica public.case_outreach «case_outreach_select» · SELECT · PERMISSIVE · authenticated · USING case_access_by_id(case_id, false) · CHECK -
politica public.club_recommendations «recs_delete» · DELETE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_club_admin(organization_id) OR is_admin()) · CHECK -
politica public.club_recommendations «recs_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK is_club_admin(organization_id)
politica public.club_recommendations «recs_select_public» · SELECT · PERMISSIVE · anon · USING ((status = 'published'::text) AND can_view_athlete(athlete_id, 'profile'::text)) · CHECK -
politica public.club_recommendations «recs_select» · SELECT · PERMISSIVE · authenticated · USING (((status = 'published'::text) AND can_view_athlete(athlete_id, 'profile'::text)) OR (athlete_id = ( SELECT auth.uid() AS uid)) OR is_guardian_of(athlete_id) OR is_org_member(organization_id) OR is_admin()) · CHECK -
politica public.club_recommendations «recs_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_guardian_of(athlete_id) OR is_club_admin(organization_id)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_guardian_of(athlete_id) OR is_club_admin(organization_id))
politica public.club_roster «roster_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_profile'::text) OR is_org_member(organization_id) OR is_admin()) · CHECK -
politica public.club_roster «roster_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_club_admin(organization_id)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_club_admin(organization_id))
politica public.club_roster_invites «roster_inv_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((created_by = ( SELECT auth.uid() AS uid)) AND is_club_admin(organization_id) AND (uses = 0) AND (status = 'active'::text))
politica public.club_roster_invites «roster_inv_revoke» · UPDATE · PERMISSIVE · authenticated · USING is_club_admin(organization_id) · CHECK (is_club_admin(organization_id) AND (status = 'revoked'::text))
politica public.club_roster_invites «roster_inv_select» · SELECT · PERMISSIVE · authenticated · USING (is_org_member(organization_id) OR is_admin()) · CHECK -
politica public.consents «consents_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((user_id = ( SELECT auth.uid() AS uid)) AND (guardian_id IS NULL) AND ((NOT granted) OR (NOT requires_guardian_consent(user_id, purpose))))
politica public.consents «consents_select_guardian» · SELECT · PERMISSIVE · authenticated · USING (guardian_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.consents «consents_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.contact_messages «cmsg_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (is_contact_participant(request_id) AND (NOT contact_thread_frozen(request_id)) AND (NOT (EXISTS ( SELECT 1 FROM contact_requests r WHERE ((r.id = contact_messages.request_id) AND (((r.athlete_id <> ( SELECT auth.uid() AS uid)) AND has_block_with(r.athlete_id)) OR ((r.requested_by <> ( SELECT auth.uid() AS uid)) AND has_block_with(r.requested_by))))))) AND (EXISTS ( SELECT 1 FROM contact_requests r WHERE ((r.id = contact_messages.request_id) AND ((r.athlete_id = ( SELECT auth.uid() AS uid)) OR is_active_guardian(r.athlete_id) OR agency_may_message(r.organization_id, r.athlete_id))))))
politica public.contact_messages «cmsg_select» · SELECT · PERMISSIVE · authenticated · USING is_contact_participant(request_id) · CHECK -
politica public.contact_messages «guardians_with_scope_view_adult_messages» · SELECT · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM contact_requests r WHERE ((r.id = contact_messages.request_id) AND (NOT r.is_minor_at_request) AND guardian_has_scope(r.athlete_id, 'athlete.messages.view'::text)))) · CHECK -
politica public.contact_requests «contact_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((requested_by = ( SELECT auth.uid() AS uid)) AND org_can(organization_id, 'contact'::text) AND can_view_athlete(athlete_id))
politica public.contact_requests «contact_update» · UPDATE · PERMISSIVE · authenticated · USING is_contact_participant(id) · CHECK is_contact_participant(id)
politica public.contact_requests «parties_and_guardians_view_contact_requests» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_org_member(organization_id) OR (is_minor_at_request AND is_active_guardian(athlete_id)) OR guardian_has_scope(athlete_id, 'athlete.contacts.view'::text)) · CHECK -
politica public.contact_thread_reads «contact_thread_reads_own» · SELECT · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.content_report_events «content_report_events_select» · SELECT · PERMISSIVE · authenticated · USING has_admin_role('trust_safety'::text) · CHECK -
politica public.content_reports «reports_admin» · UPDATE · PERMISSIVE · authenticated · USING has_admin_role('trust_safety'::text) · CHECK has_admin_role('trust_safety'::text)
politica public.content_reports «reports_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (( SELECT auth.uid() AS uid) IS NOT NULL)
politica public.content_reports «reports_select» · SELECT · PERMISSIVE · authenticated · USING ((reporter_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.cookie_consent_logs «cookies_admin_read» · SELECT · PERMISSIVE · authenticated · USING is_admin() · CHECK -
politica public.cookie_consent_logs «cookies_insert» · INSERT · PERMISSIVE · anon,authenticated · USING - · CHECK ((user_id IS NULL) OR (user_id = ( SELECT auth.uid() AS uid)))
politica public.data_subject_requests «dsr_admin_update» · UPDATE · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.data_subject_requests «dsr_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((user_id = ( SELECT auth.uid() AS uid)) AND (status = 'received'::text) AND (resolved_at IS NULL))
politica public.data_subject_requests «dsr_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.discovery_usage «du_own» · SELECT · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.document_access_grants «athlete_or_guardian_revoke_document_grants» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text) OR guardian_has_scope(athlete_id, 'athlete.documents.approve_share'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text) OR guardian_has_scope(athlete_id, 'athlete.documents.approve_share'::text))
politica public.document_access_grants «doc_grants_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text) OR guardian_has_scope(athlete_id, 'athlete.documents.approve_share'::text))
politica public.document_access_grants «parties_view_document_grants» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR guardian_has_scope(athlete_id, 'athlete.documents.view'::text) OR is_admin() OR (org_can(organization_id, 'candidates'::text) AND ((grantee_user_id IS NULL) OR (grantee_user_id = ( SELECT auth.uid() AS uid))))) · CHECK -
politica public.email_verifications «ev_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.entitlements «entitlements_admin_read» · SELECT · PERMISSIVE · authenticated · USING has_admin_role('finance'::text) · CHECK -
politica public.entitlements «entitlements_finance_revoke» · UPDATE · PERMISSIVE · authenticated · USING has_admin_role('finance'::text) · CHECK has_admin_role('finance'::text)
politica public.entitlements «entitlements_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR has_family_link(user_id, 'view_profile'::text) OR is_admin()) · CHECK -
politica public.family_cost_scenarios «fcs_delete» · DELETE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_costs'::text)) · CHECK -
politica public.family_cost_scenarios «fcs_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_costs'::text)) AND (created_by = ( SELECT auth.uid() AS uid)) AND ((offer_id IS NULL) OR (EXISTS ( SELECT 1 FROM athlete_offers o WHERE ((o.id = family_cost_scenarios.offer_id) AND (o.athlete_id = family_cost_scenarios.athlete_id))))))
politica public.family_cost_scenarios «fcs_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_costs'::text)) · CHECK -
politica public.family_cost_scenarios «fcs_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_costs'::text)) · CHECK (((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_costs'::text)) AND ((offer_id IS NULL) OR (EXISTS ( SELECT 1 FROM athlete_offers o WHERE ((o.id = family_cost_scenarios.offer_id) AND (o.athlete_id = family_cost_scenarios.athlete_id))))))
politica public.family_cost_settings «fcset_delete» · DELETE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_costs'::text)) · CHECK -
politica public.family_cost_settings «fcset_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_costs'::text))
politica public.family_cost_settings «fcset_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_costs'::text)) · CHECK -
politica public.family_cost_settings «fcset_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_costs'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_costs'::text))
politica public.family_notes «family_notes_delete» · DELETE · PERMISSIVE · authenticated · USING (author_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.family_notes «family_notes_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((author_id = ( SELECT auth.uid() AS uid)) AND (is_active_guardian(athlete_id) OR ((athlete_id = ( SELECT auth.uid() AS uid)) AND (visibility = 'family'::text))) AND (body !~* '<\s*script|javascript:|on[a-z]+\s*='::text))
politica public.family_notes «family_notes_select» · SELECT · PERMISSIVE · authenticated · USING ((author_id = ( SELECT auth.uid() AS uid)) OR is_active_guardian(athlete_id) OR ((visibility = 'family'::text) AND (athlete_id = ( SELECT auth.uid() AS uid)))) · CHECK -
politica public.family_policies «family_policies_read» · SELECT · PERMISSIVE · authenticated · USING true · CHECK -
politica public.feature_flags «feature_flags_read» · SELECT · PERMISSIVE · anon,authenticated · USING true · CHECK -
politica public.guardian_attestations «guardian_attestations_select» · SELECT · PERMISSIVE · authenticated · USING ((parent_id = ( SELECT auth.uid() AS uid)) OR (athlete_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.info_requests «info_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (org_can(organization_id, 'request_info'::text) AND (requested_by = ( SELECT auth.uid() AS uid)) AND can_view_athlete(athlete_id, 'profile'::text))
politica public.info_requests «info_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_documents'::text) OR org_can(organization_id, 'candidates'::text)) · CHECK -
politica public.institution_claims «claims_admin_update» · UPDATE · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.institution_claims «claims_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.institution_claims «claims_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.institution_programs «programs_read» · SELECT · PERMISSIVE · anon,authenticated · USING true · CHECK -
politica public.institution_programs «programs_write» · ALL · PERMISSIVE · authenticated · USING (is_admin() OR (EXISTS ( SELECT 1 FROM organizations o WHERE ((o.institution_id = institution_programs.institution_id) AND (o.verification_status = 'verified'::verification_status) AND is_org_member(o.id, true))))) · CHECK (is_admin() OR (EXISTS ( SELECT 1 FROM organizations o WHERE ((o.institution_id = institution_programs.institution_id) AND (o.verification_status = 'verified'::verification_status) AND is_org_member(o.id, true)))))
politica public.institutions «institutions_admin_delete» · DELETE · PERMISSIVE · authenticated · USING is_admin() · CHECK -
politica public.institutions «institutions_admin_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK is_admin()
politica public.institutions «institutions_read» · SELECT · PERMISSIVE · anon,authenticated · USING true · CHECK -
politica public.institutions «institutions_update» · UPDATE · PERMISSIVE · authenticated · USING (is_admin() OR (EXISTS ( SELECT 1 FROM organizations o WHERE ((o.institution_id = institutions.id) AND (o.verification_status = 'verified'::verification_status) AND is_org_member(o.id, true))))) · CHECK (is_admin() OR (EXISTS ( SELECT 1 FROM organizations o WHERE ((o.institution_id = institutions.id) AND (o.verification_status = 'verified'::verification_status) AND is_org_member(o.id, true)))))
politica public.match_signals «match_signals_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (athlete_id = ( SELECT auth.uid() AS uid))
politica public.match_signals «match_signals_select» · SELECT · PERMISSIVE · authenticated · USING (athlete_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.metric_definitions «metric_definitions_read» · SELECT · PERMISSIVE · authenticated · USING is_admin() · CHECK -
politica public.moderation_actions «moderation_actions_select» · SELECT · PERMISSIVE · authenticated · USING (has_admin_role('trust_safety'::text) OR (subject_user = ( SELECT auth.uid() AS uid)) OR ((subject_org IS NOT NULL) AND is_org_member(subject_org, true))) · CHECK -
politica public.moderation_appeals «moderation_appeals_select» · SELECT · PERMISSIVE · authenticated · USING ((appellant_id = ( SELECT auth.uid() AS uid)) OR has_admin_role('trust_safety'::text)) · CHECK -
politica public.news_posts «news_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (is_admin() OR ((organization_id IS NOT NULL) AND is_org_member(organization_id)))
politica public.news_posts «news_read» · SELECT · PERMISSIVE · anon,authenticated · USING ((status = 'published'::text) OR (author_id = ( SELECT auth.uid() AS uid)) OR (athlete_id = ( SELECT auth.uid() AS uid)) OR ((organization_id IS NOT NULL) AND is_org_member(organization_id)) OR is_admin()) · CHECK -
politica public.news_posts «news_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR ((organization_id IS NOT NULL) AND is_org_member(organization_id)) OR is_admin()) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR ((organization_id IS NOT NULL) AND is_org_member(organization_id)) OR is_admin())
politica public.notification_preferences «notif_prefs_own» · ALL · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.notifications «notifications_delete» · DELETE · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.notifications «notifications_select» · SELECT · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.notifications «notifications_update» · UPDATE · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.onboarding_checklist_state «onboarding_checklist_delete» · DELETE · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.onboarding_checklist_state «onboarding_checklist_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.onboarding_checklist_state «onboarding_checklist_select» · SELECT · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.onboarding_checklist_state «onboarding_checklist_update» · UPDATE · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.opportunities «opps_delete» · DELETE · PERMISSIVE · authenticated · USING (((status = ANY (ARRAY['draft'::opportunity_status, 'rejected'::opportunity_status])) AND org_can_scope(organization_id, 'opportunities'::text, program_id, team_id)) OR is_admin()) · CHECK -
politica public.opportunities «opps_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((created_by = ( SELECT auth.uid() AS uid)) AND org_can_scope(organization_id, 'opportunities'::text, program_id, team_id) AND (EXISTS ( SELECT 1 FROM organizations o WHERE ((o.id = opportunities.organization_id) AND (o.type = ANY (ARRAY['university'::org_type, 'college'::org_type, 'club'::org_type, 'academy'::org_type]))))))
politica public.opportunities «opps_select» · SELECT · PERMISSIVE · anon,authenticated · USING (opportunity_is_public(id) OR (created_by = ( SELECT auth.uid() AS uid)) OR org_can_scope(organization_id, 'opportunities'::text, program_id, team_id) OR org_can_scope(organization_id, 'candidates'::text, program_id, team_id) OR is_admin()) · CHECK -
politica public.opportunities «opps_update» · UPDATE · PERMISSIVE · authenticated · USING (org_can_scope(organization_id, 'opportunities'::text, program_id, team_id) OR is_admin()) · CHECK (org_can_scope(organization_id, 'opportunities'::text, program_id, team_id) OR is_admin())
politica public.opportunity_attendance «attendance_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_applications'::text) OR org_can_opp(opportunity_id, 'candidates'::text) OR is_admin()) · CHECK -
politica public.opportunity_cost_components «opportunity_cost_components_delete» · DELETE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_cost_components.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id)))) · CHECK -
politica public.opportunity_cost_components «opportunity_cost_components_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_cost_components.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id))))
politica public.opportunity_cost_components «opportunity_cost_components_select» · SELECT · PERMISSIVE · anon,authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE (o.id = opportunity_cost_components.opportunity_id))) · CHECK -
politica public.opportunity_cost_components «opportunity_cost_components_update» · UPDATE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_cost_components.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id)))) · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_cost_components.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id))))
politica public.opportunity_invitations «invitations_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_applications'::text) OR is_active_agent_for(athlete_id) OR org_can_opp(opportunity_id, 'candidates'::text) OR is_admin()) · CHECK -
politica public.opportunity_outcomes «outcomes_select» · SELECT · PERMISSIVE · authenticated · USING (org_can_opp(opportunity_id, 'candidates'::text) OR is_admin()) · CHECK -
politica public.opportunity_questions «oq_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK true
politica public.opportunity_questions «oq_select_public» · SELECT · PERMISSIVE · anon · USING ((answered_at IS NOT NULL) AND (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_questions.opportunity_id) AND (o.status = 'published'::opportunity_status))))) · CHECK -
politica public.opportunity_questions «oq_select» · SELECT · PERMISSIVE · authenticated · USING (((answered_at IS NOT NULL) AND (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_questions.opportunity_id) AND (o.status = 'published'::opportunity_status))))) OR (asker_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_questions.opportunity_id) AND is_org_member(o.organization_id)))) OR is_admin()) · CHECK -
politica public.opportunity_questions «oq_update» · UPDATE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_questions.opportunity_id) AND is_org_member(o.organization_id)))) · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_questions.opportunity_id) AND is_org_member(o.organization_id))))
politica public.opportunity_registration_events «registration_events_select» · SELECT · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunity_registrations r WHERE (r.id = opportunity_registration_events.registration_id))) · CHECK -
politica public.opportunity_registrations «registrations_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_applications'::text) OR is_active_agent_for(athlete_id) OR org_can_opp(opportunity_id, 'candidates'::text) OR is_admin()) · CHECK -
politica public.opportunity_required_materials «opportunity_required_materials_delete» · DELETE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_required_materials.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id)))) · CHECK -
politica public.opportunity_required_materials «opportunity_required_materials_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_required_materials.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id))))
politica public.opportunity_required_materials «opportunity_required_materials_select» · SELECT · PERMISSIVE · anon,authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE (o.id = opportunity_required_materials.opportunity_id))) · CHECK -
politica public.opportunity_required_materials «opportunity_required_materials_update» · UPDATE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_required_materials.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id)))) · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_required_materials.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id))))
politica public.opportunity_requirements «opportunity_requirements_delete» · DELETE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_requirements.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id)))) · CHECK -
politica public.opportunity_requirements «opportunity_requirements_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_requirements.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id))))
politica public.opportunity_requirements «opportunity_requirements_select» · SELECT · PERMISSIVE · anon,authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE (o.id = opportunity_requirements.opportunity_id))) · CHECK -
politica public.opportunity_requirements «opportunity_requirements_update» · UPDATE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_requirements.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id)))) · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = opportunity_requirements.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id))))
politica public.org_activity «org_activity_select» · SELECT · PERMISSIVE · authenticated · USING (org_can(organization_id, 'candidates'::text) OR ((athlete_id IS NULL) AND org_can(organization_id, 'audit'::text)) OR is_admin()) · CHECK -
politica public.org_assignment_log «oal_select» · SELECT · PERMISSIVE · authenticated · USING org_can(organization_id, 'candidates'::text) · CHECK -
politica public.org_candidates «candidates_select» · SELECT · PERMISSIVE · authenticated · USING org_can_scope(organization_id, 'candidates'::text, program_id, team_id) · CHECK -
politica public.org_candidates «candidates_update» · UPDATE · PERMISSIVE · authenticated · USING org_can_scope(organization_id, 'pipeline'::text, program_id, team_id) · CHECK org_can_scope(organization_id, 'pipeline'::text, program_id, team_id)
politica public.org_candidates «candidates_write» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (org_can_scope(organization_id, 'pipeline'::text, program_id, team_id) AND can_view_athlete(athlete_id, 'profile'::text) AND org_may_handle_athlete(organization_id, athlete_id))
politica public.org_labels «org_labels_select» · SELECT · PERMISSIVE · authenticated · USING org_can(organization_id, 'shortlist'::text, program_id) · CHECK -
politica public.org_labels «org_labels_write» · ALL · PERMISSIVE · authenticated · USING org_can(organization_id, 'shortlist'::text, program_id) · CHECK org_can(organization_id, 'shortlist'::text, program_id)
politica public.org_notes «org_notes_delete» · DELETE · PERMISSIVE · authenticated · USING ((author_id = ( SELECT auth.uid() AS uid)) AND org_can(organization_id, 'notes'::text)) · CHECK -
politica public.org_notes «org_notes_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (org_can(organization_id, 'notes'::text) AND (author_id = ( SELECT auth.uid() AS uid)))
politica public.org_notes «org_notes_select» · SELECT · PERMISSIVE · authenticated · USING org_can(organization_id, 'notes'::text) · CHECK -
politica public.org_notes «org_notes_update» · UPDATE · PERMISSIVE · authenticated · USING ((author_id = ( SELECT auth.uid() AS uid)) AND org_can(organization_id, 'notes'::text)) · CHECK ((author_id = ( SELECT auth.uid() AS uid)) AND org_can(organization_id, 'notes'::text))
politica public.org_programs «org_programs_select» · SELECT · PERMISSIVE · authenticated · USING (is_org_member(organization_id) OR is_admin()) · CHECK -
politica public.org_programs «org_programs_write» · ALL · PERMISSIVE · authenticated · USING org_can(organization_id, 'manage_programs'::text) · CHECK org_can(organization_id, 'manage_programs'::text)
politica public.org_saved_searches «oss_delete» · DELETE · PERMISSIVE · authenticated · USING (created_by = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.org_saved_searches «oss_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (org_can(organization_id, 'discover'::text, program_id) AND (created_by = ( SELECT auth.uid() AS uid)))
politica public.org_saved_searches «oss_select» · SELECT · PERMISSIVE · authenticated · USING (org_can(organization_id, 'discover'::text, program_id) AND ((visibility = 'team'::text) OR (created_by = ( SELECT auth.uid() AS uid)))) · CHECK -
politica public.org_saved_searches «oss_update» · UPDATE · PERMISSIVE · authenticated · USING ((created_by = ( SELECT auth.uid() AS uid)) AND org_can(organization_id, 'discover'::text, program_id)) · CHECK ((created_by = ( SELECT auth.uid() AS uid)) AND org_can(organization_id, 'discover'::text, program_id))
politica public.org_shortlist_member_labels «osml_select» · SELECT · PERMISSIVE · authenticated · USING can_see_shortlist(shortlist_id) · CHECK -
politica public.org_shortlist_member_labels «osml_write» · ALL · PERMISSIVE · authenticated · USING can_edit_shortlist(shortlist_id) · CHECK (can_edit_shortlist(shortlist_id) AND (EXISTS ( SELECT 1 FROM (org_labels l JOIN org_shortlists s ON ((s.id = org_shortlist_member_labels.shortlist_id))) WHERE ((l.id = org_shortlist_member_labels.label_id) AND (l.organization_id = s.organization_id)))))
politica public.org_shortlist_members «slm_delete» · DELETE · PERMISSIVE · authenticated · USING can_edit_shortlist(shortlist_id) · CHECK -
politica public.org_shortlist_members «slm_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (can_edit_shortlist(shortlist_id) AND can_view_athlete(athlete_id, 'profile'::text) AND (organization_id = ( SELECT org_shortlists.organization_id FROM org_shortlists WHERE (org_shortlists.id = org_shortlist_members.shortlist_id))))
politica public.org_shortlist_members «slm_select» · SELECT · PERMISSIVE · authenticated · USING can_see_shortlist(shortlist_id) · CHECK -
politica public.org_shortlist_members «slm_update» · UPDATE · PERMISSIVE · authenticated · USING can_edit_shortlist(shortlist_id) · CHECK can_edit_shortlist(shortlist_id)
politica public.org_shortlists «shortlists_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (org_can(organization_id, 'shortlist'::text, program_id) AND (owner_id = ( SELECT auth.uid() AS uid)))
politica public.org_shortlists «shortlists_select» · SELECT · PERMISSIVE · authenticated · USING ((status <> 'deleted'::text) AND org_can(organization_id, 'shortlist'::text, program_id) AND ((owner_id = ( SELECT auth.uid() AS uid)) OR (visibility = ANY (ARRAY['team'::text, 'program'::text])) OR org_can(organization_id, 'manage_members'::text) OR (EXISTS ( SELECT 1 FROM shortlist_access a WHERE ((a.shortlist_id = org_shortlists.id) AND (a.user_id = ( SELECT auth.uid() AS uid)) AND (a.revoked_at IS NULL)))))) · CHECK -
politica public.org_shortlists «shortlists_update» · UPDATE · PERMISSIVE · authenticated · USING (org_can(organization_id, 'shortlist'::text, program_id) AND ((owner_id = ( SELECT auth.uid() AS uid)) OR (visibility = ANY (ARRAY['team'::text, 'program'::text])) OR org_can(organization_id, 'manage_members'::text) OR (EXISTS ( SELECT 1 FROM shortlist_access a WHERE ((a.shortlist_id = org_shortlists.id) AND (a.user_id = ( SELECT auth.uid() AS uid)) AND (a.revoked_at IS NULL) AND (a.access_role = 'editor'::text)))))) · CHECK org_can(organization_id, 'shortlist'::text, program_id)
politica public.org_tasks «org_tasks_select» · SELECT · PERMISSIVE · authenticated · USING org_can(organization_id, 'tasks'::text) · CHECK -
politica public.org_tasks «org_tasks_write» · ALL · PERMISSIVE · authenticated · USING org_can(organization_id, 'tasks'::text) · CHECK org_can(organization_id, 'tasks'::text)
politica public.org_teams «org_teams_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (org_can(organization_id, 'manage_programs'::text) AND (created_by = ( SELECT auth.uid() AS uid)))
politica public.org_teams «org_teams_select» · SELECT · PERMISSIVE · authenticated · USING (is_org_member(organization_id) OR is_admin() OR (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.team_id = org_teams.id) AND (o.status = 'published'::opportunity_status))))) · CHECK -
politica public.org_teams «org_teams_update» · UPDATE · PERMISSIVE · authenticated · USING org_can(organization_id, 'manage_programs'::text) · CHECK org_can(organization_id, 'manage_programs'::text)
politica public.organization_domains «org_domains_admin_update» · UPDATE · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.organization_domains «org_domains_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (org_can(organization_id, 'manage_org'::text) AND (status = 'pending'::text) AND (created_by = ( SELECT auth.uid() AS uid)))
politica public.organization_domains «org_domains_select» · SELECT · PERMISSIVE · authenticated · USING (is_org_member(organization_id) OR is_admin() OR (status = 'verified'::text)) · CHECK -
politica public.organization_invitations «org_inv_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((invited_by = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND (accepted_by IS NULL) AND is_org_member(organization_id, true))
politica public.organization_invitations «org_inv_revoke» · UPDATE · PERMISSIVE · authenticated · USING is_org_member(organization_id, true) · CHECK (is_org_member(organization_id, true) AND (status = 'revoked'::text))
politica public.organization_invitations «org_inv_select» · SELECT · PERMISSIVE · authenticated · USING (is_org_member(organization_id, true) OR is_admin()) · CHECK -
politica public.organization_members «members_admin» · ALL · PERMISSIVE · authenticated · USING (org_can(organization_id, 'manage_members'::text) OR is_admin()) · CHECK (org_can(organization_id, 'manage_members'::text) OR is_admin())
politica public.organization_members «members_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_org_member(organization_id) OR is_admin()) · CHECK -
politica public.organization_membership_records «membership_records_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR org_can(organization_id, 'manage_members'::text) OR org_can(organization_id, 'audit'::text) OR is_admin()) · CHECK -
politica public.organizations «orgs_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((created_by = ( SELECT auth.uid() AS uid)) AND (verification_status = ANY (ARRAY['unverified'::verification_status, 'submitted'::verification_status])) AND (((type = ANY (ARRAY['university'::org_type, 'college'::org_type])) AND has_role('university'::app_role)) OR ((type = ANY (ARRAY['club'::org_type, 'academy'::org_type])) AND (has_role('coach'::app_role) OR has_role('university'::app_role))) OR ((type = 'agency'::org_type) AND has_role('agent'::app_role)) OR ((type = 'brand'::org_type) AND has_role('brand'::app_role))))
politica public.organizations «orgs_select» · SELECT · PERMISSIVE · anon,authenticated · USING ((verification_status = 'verified'::verification_status) OR (created_by = ( SELECT auth.uid() AS uid)) OR is_org_member(id) OR is_admin()) · CHECK -
politica public.organizations «orgs_update» · UPDATE · PERMISSIVE · authenticated · USING (is_org_member(id, true) OR is_admin()) · CHECK (is_org_member(id, true) OR is_admin())
politica public.outreach_contacts «outreach_contacts_admin» · ALL · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.outreach_events «outreach_events_admin_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (is_admin() AND (actor_id = ( SELECT auth.uid() AS uid)))
politica public.outreach_events «outreach_events_admin_read» · SELECT · PERMISSIVE · authenticated · USING is_admin() · CHECK -
politica public.parent_athlete_links «links_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((invited_by = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::link_status) AND (approved_at IS NULL) AND (((parent_id = ( SELECT auth.uid() AS uid)) AND (athlete_id IS NULL) AND has_role('parent'::app_role)) OR ((athlete_id = ( SELECT auth.uid() AS uid)) AND (parent_id IS NULL) AND has_role('athlete'::app_role))))
politica public.parent_athlete_links «links_select» · SELECT · PERMISSIVE · authenticated · USING ((parent_id = ( SELECT auth.uid() AS uid)) OR (athlete_id = ( SELECT auth.uid() AS uid)) OR (invited_by = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.parent_athlete_links «links_update» · UPDATE · PERMISSIVE · authenticated · USING ((parent_id = ( SELECT auth.uid() AS uid)) OR (athlete_id = ( SELECT auth.uid() AS uid))) · CHECK ((parent_id = ( SELECT auth.uid() AS uid)) OR (athlete_id = ( SELECT auth.uid() AS uid)))
politica public.passport_field_policies «pfp_own» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))
politica public.payment_requirements «payments_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_applications'::text) OR org_can_opp(opportunity_id, 'candidates'::text) OR is_admin()) · CHECK -
politica public.pipeline_contacts «athlete_or_guardian_view_pipeline_contacts» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text)) · CHECK -
politica public.pipeline_contacts «pipeline_contacts_delete» · DELETE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text))) · CHECK -
politica public.pipeline_contacts «pipeline_contacts_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text))) AND (EXISTS ( SELECT 1 FROM saved_items s WHERE ((s.id = pipeline_contacts.process_id) AND (s.athlete_id = pipeline_contacts.athlete_id)))))
politica public.pipeline_contacts «pipeline_contacts_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text))) · CHECK (((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text))) AND (EXISTS ( SELECT 1 FROM saved_items s WHERE ((s.id = pipeline_contacts.process_id) AND (s.athlete_id = pipeline_contacts.athlete_id)))))
politica public.pipeline_events «athlete_or_guardian_view_pipeline_events» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text)) · CHECK -
politica public.pipeline_events «pipeline_events_delete» · DELETE · PERMISSIVE · authenticated · USING ((source = 'user'::text) AND (kind = ANY (ARRAY['note'::text, 'interaction'::text])) AND ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))) · CHECK -
politica public.pipeline_events «pipeline_events_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) AND (EXISTS ( SELECT 1 FROM saved_items s WHERE ((s.id = pipeline_events.process_id) AND (s.athlete_id = pipeline_events.athlete_id)))))
politica public.pipeline_tasks «pipeline_tasks_family_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (is_active_guardian(athlete_id) AND (created_by = ( SELECT auth.uid() AS uid)) AND (owner = ANY (ARRAY['guardian'::text, 'both'::text])) AND (source = 'family'::text) AND ((process_id IS NULL) OR (EXISTS ( SELECT 1 FROM saved_items s WHERE ((s.id = pipeline_tasks.process_id) AND (s.athlete_id = pipeline_tasks.athlete_id))))))
politica public.pipeline_tasks «pipeline_tasks_family_update» · UPDATE · PERMISSIVE · authenticated · USING (is_active_guardian(athlete_id) AND (owner = ANY (ARRAY['guardian'::text, 'both'::text]))) · CHECK (is_active_guardian(athlete_id) AND (owner = ANY (ARRAY['guardian'::text, 'both'::text])))
politica public.pipeline_tasks «pipeline_tasks_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_profile'::text)) · CHECK -
politica public.pipeline_tasks «pipeline_tasks_write» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK (((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) AND ((process_id IS NULL) OR (EXISTS ( SELECT 1 FROM saved_items s WHERE ((s.id = pipeline_tasks.process_id) AND (s.athlete_id = pipeline_tasks.athlete_id))))))
politica public.plan_catalog «plan_catalog_read» · SELECT · PERMISSIVE · anon,authenticated · USING active · CHECK -
politica public.private_profile_data «private_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.private_profile_data «private_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.private_profile_data «private_update» · UPDATE · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.process_documents «athlete_or_guardian_view_process_documents» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text)) · CHECK -
politica public.process_documents «process_documents_delete» · DELETE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text))) · CHECK -
politica public.process_documents «process_documents_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text))) AND (EXISTS ( SELECT 1 FROM saved_items s WHERE ((s.id = process_documents.process_id) AND (s.athlete_id = process_documents.athlete_id)))) AND ((document_id IS NULL) OR (EXISTS ( SELECT 1 FROM athlete_documents d WHERE ((d.id = process_documents.document_id) AND (d.athlete_id = process_documents.athlete_id))))))
politica public.process_documents «process_documents_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text))) · CHECK (((athlete_id = ( SELECT auth.uid() AS uid)) OR (has_family_link(athlete_id, 'edit_profile'::text) AND guardian_has_scope(athlete_id, 'athlete.pipeline.view'::text))) AND (EXISTS ( SELECT 1 FROM saved_items s WHERE ((s.id = process_documents.process_id) AND (s.athlete_id = process_documents.athlete_id)))) AND ((document_id IS NULL) OR (EXISTS ( SELECT 1 FROM athlete_documents d WHERE ((d.id = process_documents.document_id) AND (d.athlete_id = process_documents.athlete_id))))))
politica public.product_events «events_admin_read» · SELECT · PERMISSIVE · authenticated · USING is_admin() · CHECK -
politica public.product_events «events_own_read» · SELECT · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.professional_credentials «credentials_delete» · DELETE · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) AND (status <> 'verified'::text)) · CHECK -
politica public.professional_credentials «credentials_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((user_id = ( SELECT auth.uid() AS uid)) AND has_role('agent'::app_role))
politica public.professional_credentials «credentials_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin() OR ((organization_id IS NOT NULL) AND is_org_member(organization_id, true))) · CHECK -
politica public.professional_credentials «credentials_update» · UPDATE · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.profiles «profiles_select_authenticated» · SELECT · PERMISSIVE · authenticated · USING ((id = ( SELECT auth.uid() AS uid)) OR is_admin() OR can_view_athlete(id) OR is_listed_adult_profile(id)) · CHECK -
politica public.profiles «profiles_select» · SELECT · PERMISSIVE · anon · USING (is_admin() OR can_view_athlete(id)) · CHECK -
politica public.profiles «profiles_update_own» · UPDATE · PERMISSIVE · authenticated · USING (id = ( SELECT auth.uid() AS uid)) · CHECK (id = ( SELECT auth.uid() AS uid))
politica public.program_enrollments «enrollments_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_applications'::text) OR is_active_agent_for(athlete_id) OR org_can_opp(opportunity_id, 'candidates'::text) OR is_admin()) · CHECK -
politica public.program_memberships «program_memberships_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((org_can(organization_id, 'manage_members'::text) OR org_can(organization_id, 'manage_programs'::text)) AND (granted_by = ( SELECT auth.uid() AS uid)) AND (status = 'active'::text))
politica public.program_memberships «program_memberships_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR org_can(organization_id, 'manage_members'::text) OR is_admin()) · CHECK -
politica public.program_memberships «program_memberships_update» · UPDATE · PERMISSIVE · authenticated · USING (org_can(organization_id, 'manage_members'::text) OR org_can(organization_id, 'manage_programs'::text)) · CHECK (org_can(organization_id, 'manage_members'::text) OR org_can(organization_id, 'manage_programs'::text))
politica public.recruiting_case_activities «case_activities_delete» · DELETE · PERMISSIVE · authenticated · USING ((kind <> 'stage_change'::text) AND (actor_id = ( SELECT auth.uid() AS uid))) · CHECK -
politica public.recruiting_case_activities «case_activities_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((kind <> 'stage_change'::text) AND (actor_id = ( SELECT auth.uid() AS uid)) AND case_access_by_id(case_id, true))
politica public.recruiting_case_activities «case_activities_select» · SELECT · PERMISSIVE · authenticated · USING (case_access_by_id(case_id, false) OR ((kind = 'stage_change'::text) AND (EXISTS ( SELECT 1 FROM recruiting_cases c WHERE ((c.id = recruiting_case_activities.case_id) AND (c.athlete_id = ( SELECT auth.uid() AS uid)) AND c.shared_with_athlete))))) · CHECK -
politica public.recruiting_case_tasks «case_tasks_delete» · DELETE · PERMISSIVE · authenticated · USING case_access_by_id(case_id, true) · CHECK -
politica public.recruiting_case_tasks «case_tasks_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK case_access_by_id(case_id, true)
politica public.recruiting_case_tasks «case_tasks_select» · SELECT · PERMISSIVE · authenticated · USING case_access_by_id(case_id, false) · CHECK -
politica public.recruiting_case_tasks «case_tasks_update» · UPDATE · PERMISSIVE · authenticated · USING case_access_by_id(case_id, true) · CHECK case_access_by_id(case_id, true)
politica public.recruiting_cases «recruiting_cases_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (agency_can_write(agency_id) AND case_access(agency_id, athlete_id, true, sport_id))
politica public.recruiting_cases «recruiting_cases_select» · SELECT · PERMISSIVE · authenticated · USING (case_access(agency_id, athlete_id, false, sport_id) OR ((athlete_id = ( SELECT auth.uid() AS uid)) AND shared_with_athlete)) · CHECK -
politica public.recruiting_cases «recruiting_cases_update» · UPDATE · PERMISSIVE · authenticated · USING (agency_can_write(agency_id) AND case_access(agency_id, athlete_id, true, sport_id)) · CHECK (agency_can_write(agency_id) AND case_access(agency_id, athlete_id, true, sport_id))
politica public.recruiting_link_views «rlink_views_select» · SELECT · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM recruiting_links l WHERE ((l.id = recruiting_link_views.link_id) AND ((l.athlete_id = ( SELECT auth.uid() AS uid)) OR is_guardian_of(l.athlete_id))))) · CHECK -
politica public.recruiting_links «rlinks_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK can_manage_recruiting_links(athlete_id)
politica public.recruiting_links «rlinks_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_guardian_of(athlete_id)) · CHECK -
politica public.recruiting_links «rlinks_update» · UPDATE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_guardian_of(athlete_id)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_guardian_of(athlete_id))
politica public.recruiting_needs «needs_select» · SELECT · PERMISSIVE · authenticated · USING (org_can_scope(organization_id, 'candidates'::text, program_id, team_id) OR org_can_scope(organization_id, 'needs'::text, program_id, team_id)) · CHECK -
politica public.recruiting_needs «needs_write» · ALL · PERMISSIVE · authenticated · USING org_can_scope(organization_id, 'needs'::text, program_id, team_id) · CHECK org_can_scope(organization_id, 'needs'::text, program_id, team_id)
politica public.referral_codes «referral_codes_own» · SELECT · PERMISSIVE · authenticated · USING (user_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.referrals «referrals_admin» · SELECT · PERMISSIVE · authenticated · USING is_admin() · CHECK -
politica public.representation_agreements «agreements_select» · SELECT · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM agent_representations r WHERE ((r.id = representation_agreements.representation_id) AND ((r.athlete_id = ( SELECT auth.uid() AS uid)) OR is_admin() OR agency_manages(r.agency_id) OR is_minor_guardian_of(r.athlete_id) OR (EXISTS ( SELECT 1 FROM representation_assignments a WHERE ((a.representation_id = r.id) AND (a.user_id = ( SELECT auth.uid() AS uid)) AND (a.ended_at IS NULL)))))))) · CHECK -
politica public.representation_assignments «assignments_select» · SELECT · PERMISSIVE · authenticated · USING can_see_representation(representation_id) · CHECK -
politica public.representation_conflicts «conflicts_select» · SELECT · PERMISSIVE · authenticated · USING (is_admin() OR can_see_representation(representation_id)) · CHECK -
politica public.representation_coverage «coverage_select» · SELECT · PERMISSIVE · authenticated · USING can_see_representation(representation_id) · CHECK -
politica public.representation_fee_attestations «fee_attestations_select» · SELECT · PERMISSIVE · authenticated · USING (is_org_member(agency_id) OR (athlete_id = ( SELECT auth.uid() AS uid)) OR is_active_guardian(athlete_id) OR has_role('admin'::app_role)) · CHECK -
politica public.representation_invitations «rep_invitations_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_minor_guardian_of(athlete_id) OR is_org_member(agency_id) OR is_admin()) · CHECK -
politica public.representation_permissions «permissions_select» · SELECT · PERMISSIVE · authenticated · USING can_see_representation(representation_id) · CHECK -
politica public.safety_case_events «safety_case_events_select» · SELECT · PERMISSIVE · authenticated · USING has_admin_role('trust_safety'::text) · CHECK -
politica public.safety_cases «safety_cases_select» · SELECT · PERMISSIVE · authenticated · USING has_admin_role('trust_safety'::text) · CHECK -
politica public.saved_athletes «saved_delete» · DELETE · PERMISSIVE · authenticated · USING (owner_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.saved_athletes «saved_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((owner_id = ( SELECT auth.uid() AS uid)) AND can_view_athlete(athlete_id) AND (has_role('university'::app_role) OR has_role('coach'::app_role) OR has_role('agent'::app_role) OR has_role('brand'::app_role)))
politica public.saved_athletes «saved_select» · SELECT · PERMISSIVE · authenticated · USING (owner_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.saved_athletes «saved_update» · UPDATE · PERMISSIVE · authenticated · USING (owner_id = ( SELECT auth.uid() AS uid)) · CHECK (owner_id = ( SELECT auth.uid() AS uid))
politica public.saved_items «saved_items_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'view_profile'::text)) · CHECK -
politica public.saved_items «saved_items_write» · ALL · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text)) · CHECK ((athlete_id = ( SELECT auth.uid() AS uid)) OR has_family_link(athlete_id, 'edit_profile'::text))
politica public.saved_searches «saved_searches_owner» · ALL · PERMISSIVE · authenticated · USING (owner_id = ( SELECT auth.uid() AS uid)) · CHECK (owner_id = ( SELECT auth.uid() AS uid))
politica public.seat_assignments «seats_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1 FROM subscriptions s WHERE ((s.id = seat_assignments.subscription_id) AND can_see_billing_account(s.billing_account_id))))) · CHECK -
politica public.service_requests «service_requests_admin» · UPDATE · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.service_requests «service_requests_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.service_requests «service_requests_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.shortlist_access «sa_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR (shortlist_role(shortlist_id) = ANY (ARRAY['owner'::text, 'editor'::text]))) · CHECK -
politica public.shortlist_access «sa_write» · ALL · PERMISSIVE · authenticated · USING ((shortlist_role(shortlist_id) = 'owner'::text) OR org_can(organization_id, 'manage_members'::text)) · CHECK (((shortlist_role(shortlist_id) = 'owner'::text) OR org_can(organization_id, 'manage_members'::text)) AND ((granted_by = ( SELECT auth.uid() AS uid)) OR (revoked_at IS NOT NULL)))
politica public.showcase_entries «sen_delete» · DELETE · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_guardian_of(athlete_id) OR is_admin()) · CHECK -
politica public.showcase_entries «sen_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (((athlete_id = ( SELECT auth.uid() AS uid)) OR is_guardian_of(athlete_id)) AND (EXISTS ( SELECT 1 FROM showcase_events e WHERE ((e.id = showcase_entries.event_id) AND (e.ends_at > now())))))
politica public.showcase_entries «sen_select» · SELECT · PERMISSIVE · authenticated · USING ((athlete_id = ( SELECT auth.uid() AS uid)) OR is_guardian_of(athlete_id) OR is_admin() OR (is_verified_recruiter() AND can_view_athlete(athlete_id, 'profile'::text) AND (EXISTS ( SELECT 1 FROM showcase_events e WHERE ((e.id = showcase_entries.event_id) AND ((now() >= e.starts_at) AND (now() <= e.ends_at))))))) · CHECK -
politica public.showcase_events «sev_admin» · ALL · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.showcase_events «sev_select» · SELECT · PERMISSIVE · anon,authenticated · USING true · CHECK -
politica public.sport_positions «positions_admin» · ALL · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.sport_positions «positions_read» · SELECT · PERMISSIVE · anon,authenticated · USING true · CHECK -
politica public.sport_stat_definitions «stats_def_admin» · ALL · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.sport_stat_definitions «stats_def_read» · SELECT · PERMISSIVE · anon,authenticated · USING true · CHECK -
politica public.sports «sports_admin» · ALL · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.sports «sports_read» · SELECT · PERMISSIVE · anon,authenticated · USING true · CHECK -
politica public.sports_seasons «seasons_admin» · ALL · PERMISSIVE · authenticated · USING is_admin() · CHECK is_admin()
politica public.sports_seasons «seasons_read» · SELECT · PERMISSIVE · anon,authenticated · USING true · CHECK -
politica public.subscriptions «subscriptions_select» · SELECT · PERMISSIVE · authenticated · USING can_see_billing_account(billing_account_id) · CHECK -
politica public.support_case_notes «support_notes_select» · SELECT · PERMISSIVE · authenticated · USING (has_admin_role('support'::text) OR ((NOT internal) AND (EXISTS ( SELECT 1 FROM support_cases c WHERE ((c.id = support_case_notes.case_id) AND (c.requester_id = ( SELECT auth.uid() AS uid))))))) · CHECK -
politica public.support_cases «support_cases_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((requester_id = ( SELECT auth.uid() AS uid)) AND ((organization_id IS NULL) OR is_org_member(organization_id)))
politica public.support_cases «support_cases_select» · SELECT · PERMISSIVE · authenticated · USING ((requester_id = ( SELECT auth.uid() AS uid)) OR has_admin_role('support'::text)) · CHECK -
politica public.territory_regions «territory_regions_read» · SELECT · PERMISSIVE · anon,authenticated · USING true · CHECK -
politica public.trial_details «trial_details_delete» · DELETE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = trial_details.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id)))) · CHECK -
politica public.trial_details «trial_details_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = trial_details.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id))))
politica public.trial_details «trial_details_select» · SELECT · PERMISSIVE · anon,authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE (o.id = trial_details.opportunity_id))) · CHECK -
politica public.trial_details «trial_details_update» · UPDATE · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = trial_details.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id)))) · CHECK (EXISTS ( SELECT 1 FROM opportunities o WHERE ((o.id = trial_details.opportunity_id) AND org_can(o.organization_id, 'opportunities'::text, o.program_id))))
politica public.usage_counters «usage_select» · SELECT · PERMISSIVE · authenticated · USING ((subject_id = ( SELECT auth.uid() AS uid)) OR is_org_member(subject_id)) · CHECK -
politica public.user_blocks «user_blocks_delete» · DELETE · PERMISSIVE · authenticated · USING (blocker_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.user_blocks «user_blocks_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (blocker_id = ( SELECT auth.uid() AS uid))
politica public.user_blocks «user_blocks_select» · SELECT · PERMISSIVE · authenticated · USING (blocker_id = ( SELECT auth.uid() AS uid)) · CHECK -
politica public.user_feedback «feedback_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK (user_id = ( SELECT auth.uid() AS uid))
politica public.user_feedback «feedback_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.user_roles «roles_delete» · DELETE · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) AND (role <> 'admin'::app_role)) · CHECK -
politica public.user_roles «roles_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((user_id = ( SELECT auth.uid() AS uid)) AND (role <> 'admin'::app_role))
politica public.user_roles «roles_select» · SELECT · PERMISSIVE · authenticated · USING ((user_id = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.verification_checks «vc_select» · SELECT · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM verification_requests r WHERE (r.id = verification_checks.request_id))) · CHECK -
politica public.verification_decisions «vd_select» · SELECT · PERMISSIVE · authenticated · USING (EXISTS ( SELECT 1 FROM verification_requests r WHERE (r.id = verification_decisions.request_id))) · CHECK -
politica public.verification_evidence «ve_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((submitted_by = ( SELECT auth.uid() AS uid)) AND (validation_result = 'pending'::text) AND (EXISTS ( SELECT 1 FROM verification_requests r WHERE ((r.id = verification_evidence.request_id) AND (r.subject_user = ( SELECT auth.uid() AS uid)) AND (r.status = ANY (ARRAY['draft'::text, 'submitted'::text, 'pending_evidence'::text, 'under_review'::text]))))))
politica public.verification_evidence «ve_select» · SELECT · PERMISSIVE · authenticated · USING ((submitted_by = ( SELECT auth.uid() AS uid)) OR is_admin()) · CHECK -
politica public.verification_requests «vr_select» · SELECT · PERMISSIVE · authenticated · USING ((subject_user = ( SELECT auth.uid() AS uid)) OR (assigned_reviewer = ( SELECT auth.uid() AS uid)) OR is_admin() OR ((organization_id IS NOT NULL) AND org_can(organization_id, 'manage_members'::text))) · CHECK -
politica public.waitlist_leads «waitlist_leads_admin_read» · SELECT · PERMISSIVE · authenticated · USING is_admin() · CHECK -
politica storage.objects «docs_storage_delete» · DELETE · PERMISSIVE · authenticated · USING ((bucket_id = 'athlete-documents'::text) AND ((document_owner(name) = ( SELECT auth.uid() AS uid)) OR has_family_link(document_owner(name), 'edit_profile'::text))) · CHECK -
politica storage.objects «docs_storage_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((bucket_id = 'athlete-documents'::text) AND ((document_owner(name) = ( SELECT auth.uid() AS uid)) OR has_family_link(document_owner(name), 'edit_profile'::text)))
politica storage.objects «docs_storage_select_org_grant» · SELECT · PERMISSIVE · authenticated · USING ((bucket_id = 'athlete-documents'::text) AND (EXISTS ( SELECT 1 FROM athlete_documents d WHERE ((d.storage_path = objects.name) AND (d.athlete_id = document_owner(objects.name)) AND org_has_document_grant(d.id))))) · CHECK -
politica storage.objects «docs_storage_select» · SELECT · PERMISSIVE · authenticated · USING ((bucket_id = 'athlete-documents'::text) AND ((document_owner(name) = ( SELECT auth.uid() AS uid)) OR has_family_link(document_owner(name), 'view_documents'::text))) · CHECK -
politica storage.objects «evidence_storage_delete» · DELETE · PERMISSIVE · authenticated · USING ((bucket_id = 'verification-evidence'::text) AND (document_owner(name) = ( SELECT auth.uid() AS uid))) · CHECK -
politica storage.objects «evidence_storage_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((bucket_id = 'verification-evidence'::text) AND (document_owner(name) = ( SELECT auth.uid() AS uid)))
politica storage.objects «evidence_storage_select» · SELECT · PERMISSIVE · authenticated · USING ((bucket_id = 'verification-evidence'::text) AND ((document_owner(name) = ( SELECT auth.uid() AS uid)) OR is_admin())) · CHECK -
politica storage.objects «photos_delete» · DELETE · PERMISSIVE · authenticated · USING ((bucket_id = 'athlete-photos'::text) AND ((document_owner(name) = ( SELECT auth.uid() AS uid)) OR has_family_link(document_owner(name), 'edit_profile'::text))) · CHECK -
politica storage.objects «photos_insert» · INSERT · PERMISSIVE · authenticated · USING - · CHECK ((bucket_id = 'athlete-photos'::text) AND ((document_owner(name) = ( SELECT auth.uid() AS uid)) OR has_family_link(document_owner(name), 'edit_profile'::text)))
politica storage.objects «photos_select» · SELECT · PERMISSIVE · anon,authenticated · USING ((bucket_id = 'athlete-photos'::text) AND can_view_athlete(document_owner(name), 'profile'::text)) · CHECK -
politica storage.objects «photos_update» · UPDATE · PERMISSIVE · authenticated · USING ((bucket_id = 'athlete-photos'::text) AND ((document_owner(name) = ( SELECT auth.uid() AS uid)) OR has_family_link(document_owner(name), 'edit_profile'::text))) · CHECK -
rol anon · respeta la RLS · miembro de: ninguno
rol authenticated · respeta la RLS · miembro de: ninguno
tabla auth.users · dueño postgres · SIN RLS · anon: nada
tabla auth.users · dueño postgres · SIN RLS · authenticated: nada
tabla public.academy_attempts · dueño postgres · con RLS · anon: nada
tabla public.academy_attempts · dueño postgres · con RLS · authenticated: SELECT, INSERT
tabla public.academy_program_details · dueño postgres · con RLS · anon: SELECT
tabla public.academy_program_details · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.academy_progress · dueño postgres · con RLS · anon: nada
tabla public.academy_progress · dueño postgres · con RLS · authenticated: SELECT, INSERT, DELETE
tabla public.admin_approvals · dueño postgres · con RLS · anon: nada
tabla public.admin_approvals · dueño postgres · con RLS · authenticated: SELECT
tabla public.admin_representation_conflicts · dueño postgres · vista security_invoker · anon: nada
tabla public.admin_representation_conflicts · dueño postgres · vista security_invoker · authenticated: SELECT
tabla public.admin_roles · dueño postgres · con RLS · anon: nada
tabla public.admin_roles · dueño postgres · con RLS · authenticated: SELECT
tabla public.age_categories · dueño postgres · con RLS · anon: SELECT
tabla public.age_categories · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.agency_athlete_invites · dueño postgres · con RLS · anon: nada
tabla public.agency_athlete_invites · dueño postgres · con RLS · authenticated: SELECT
tabla public.agency_athlete_notes · dueño postgres · con RLS · anon: nada
tabla public.agency_athlete_notes · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.agency_contacts · dueño postgres · con RLS · anon: nada
tabla public.agency_contacts · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.agency_roster · dueño postgres · vista security_invoker · anon: nada
tabla public.agency_roster · dueño postgres · vista security_invoker · authenticated: SELECT
tabla public.agency_trials · dueño postgres · con RLS · anon: nada
tabla public.agency_trials · dueño postgres · con RLS · authenticated: SELECT
tabla public.agent_representations · dueño postgres · con RLS · anon: nada
tabla public.agent_representations · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.ai_conversations · dueño postgres · con RLS · anon: nada
tabla public.ai_conversations · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.ai_events · dueño postgres · con RLS · anon: nada
tabla public.ai_events · dueño postgres · con RLS · authenticated: SELECT
tabla public.ai_feedback · dueño postgres · con RLS · anon: nada
tabla public.ai_feedback · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE
tabla public.ai_messages · dueño postgres · con RLS · anon: nada
tabla public.ai_messages · dueño postgres · con RLS · authenticated: SELECT, INSERT, DELETE
tabla public.ai_preferences · dueño postgres · con RLS · anon: nada
tabla public.ai_preferences · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.ai_usage · dueño postgres · con RLS · anon: nada
tabla public.ai_usage · dueño postgres · con RLS · authenticated: SELECT
tabla public.application_notes · dueño postgres · con RLS · anon: nada
tabla public.application_notes · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.application_status_history · dueño postgres · con RLS · anon: nada
tabla public.application_status_history · dueño postgres · con RLS · authenticated: SELECT
tabla public.applications · dueño postgres · con RLS · anon: nada
tabla public.applications · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_academics · dueño postgres · con RLS · anon: nada
tabla public.athlete_academics · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_achievements · dueño postgres · con RLS · anon: SELECT
tabla public.athlete_achievements · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_career · dueño postgres · con RLS · anon: SELECT
tabla public.athlete_career · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_directory · dueño postgres · vista security_invoker · anon: nada
tabla public.athlete_directory · dueño postgres · vista security_invoker · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_discovery_settings · dueño postgres · con RLS · anon: nada
tabla public.athlete_discovery_settings · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_documents · dueño postgres · con RLS · anon: nada
tabla public.athlete_documents · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_finances · dueño postgres · con RLS · anon: nada
tabla public.athlete_finances · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_goals · dueño postgres · con RLS · anon: nada
tabla public.athlete_goals · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_languages · dueño postgres · con RLS · anon: SELECT
tabla public.athlete_languages · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_links · dueño postgres · con RLS · anon: SELECT
tabla public.athlete_links · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_offers · dueño postgres · con RLS · anon: nada
tabla public.athlete_offers · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_profiles · dueño postgres · con RLS · anon: SELECT(academics_visibility, bio, city, created_at, goals_visibility, graduation_year, headline, nationality, open_to_opportunities, photo_path, primary_position_id, profile_visibility, secondary_position_id, sport_id, sport_visibility, stats_visibility, updated_at, user_id, username, videos_visibility)
tabla public.athlete_profiles · dueño postgres · con RLS · authenticated: SELECT(academics_visibility, bio, city, created_at, goals_visibility, graduation_year, headline, nationality, open_to_opportunities, photo_path, primary_position_id, profile_visibility, secondary_position_id, sport_id, sport_visibility, stats_visibility, updated_at, user_id, username, videos_visibility), INSERT, UPDATE, DELETE
tabla public.athlete_statistics · dueño postgres · con RLS · anon: SELECT
tabla public.athlete_statistics · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_task_state · dueño postgres · con RLS · anon: nada
tabla public.athlete_task_state · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.athlete_updates · dueño postgres · con RLS · anon: SELECT
tabla public.athlete_updates · dueño postgres · con RLS · authenticated: SELECT, INSERT, DELETE
tabla public.athlete_videos · dueño postgres · con RLS · anon: SELECT
tabla public.athlete_videos · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.audit_logs · dueño postgres · con RLS · anon: nada
tabla public.audit_logs · dueño postgres · con RLS · authenticated: SELECT
tabla public.automation_dispatches · dueño postgres · con RLS · anon: nada
tabla public.automation_dispatches · dueño postgres · con RLS · authenticated: SELECT
tabla public.automation_runs · dueño postgres · con RLS · anon: nada
tabla public.automation_runs · dueño postgres · con RLS · authenticated: SELECT
tabla public.automation_settings · dueño postgres · con RLS · anon: nada
tabla public.automation_settings · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE
tabla public.billing_accounts · dueño postgres · con RLS · anon: nada
tabla public.billing_accounts · dueño postgres · con RLS · authenticated: SELECT
tabla public.billing_ledger · dueño postgres · con RLS · anon: nada
tabla public.billing_ledger · dueño postgres · con RLS · authenticated: SELECT
tabla public.brand_application_notes · dueño postgres · con RLS · anon: nada
tabla public.brand_application_notes · dueño postgres · con RLS · authenticated: SELECT, INSERT, DELETE
tabla public.brand_campaigns · dueño postgres · con RLS · anon: nada
tabla public.brand_campaigns · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.break_glass_grants · dueño postgres · con RLS · anon: nada
tabla public.break_glass_grants · dueño postgres · con RLS · authenticated: SELECT
tabla public.campaign_applications · dueño postgres · con RLS · anon: nada
tabla public.campaign_applications · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.campaign_deliverable_submissions · dueño postgres · con RLS · anon: nada
tabla public.campaign_deliverable_submissions · dueño postgres · con RLS · authenticated: SELECT
tabla public.campaign_deliverables · dueño postgres · con RLS · anon: nada
tabla public.campaign_deliverables · dueño postgres · con RLS · authenticated: SELECT
tabla public.campaign_offer_components · dueño postgres · con RLS · anon: nada
tabla public.campaign_offer_components · dueño postgres · con RLS · authenticated: SELECT
tabla public.campaign_offers · dueño postgres · con RLS · anon: nada
tabla public.campaign_offers · dueño postgres · con RLS · authenticated: SELECT
tabla public.case_outreach · dueño postgres · con RLS · anon: nada
tabla public.case_outreach · dueño postgres · con RLS · authenticated: SELECT
tabla public.club_recommendations · dueño postgres · con RLS · anon: SELECT
tabla public.club_recommendations · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.club_roster · dueño postgres · con RLS · anon: nada
tabla public.club_roster · dueño postgres · con RLS · authenticated: SELECT, UPDATE
tabla public.club_roster_invites · dueño postgres · con RLS · anon: nada
tabla public.club_roster_invites · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.consents · dueño postgres · con RLS · anon: nada
tabla public.consents · dueño postgres · con RLS · authenticated: SELECT, INSERT
tabla public.contact_messages · dueño postgres · con RLS · anon: nada
tabla public.contact_messages · dueño postgres · con RLS · authenticated: SELECT, INSERT
tabla public.contact_requests · dueño postgres · con RLS · anon: nada
tabla public.contact_requests · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.contact_thread_reads · dueño postgres · con RLS · anon: nada
tabla public.contact_thread_reads · dueño postgres · con RLS · authenticated: SELECT
tabla public.content_report_events · dueño postgres · con RLS · anon: nada
tabla public.content_report_events · dueño postgres · con RLS · authenticated: SELECT
tabla public.content_reports · dueño postgres · con RLS · anon: nada
tabla public.content_reports · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.cookie_consent_logs · dueño postgres · con RLS · anon: INSERT
tabla public.cookie_consent_logs · dueño postgres · con RLS · authenticated: SELECT, INSERT
tabla public.data_subject_requests · dueño postgres · con RLS · anon: nada
tabla public.data_subject_requests · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.discovery_usage · dueño postgres · con RLS · anon: nada
tabla public.discovery_usage · dueño postgres · con RLS · authenticated: SELECT
tabla public.document_access_grants · dueño postgres · con RLS · anon: nada
tabla public.document_access_grants · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE(expires_at, revoked_at)
tabla public.email_verifications · dueño postgres · con RLS · anon: nada
tabla public.email_verifications · dueño postgres · con RLS · authenticated: SELECT(attempts, created_at, email, email_domain, id, organization_id, result, revoked_at, sent_at, token_expires_at, user_id, verified_at)
tabla public.entitlements · dueño postgres · con RLS · anon: nada
tabla public.entitlements · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.family_cost_scenarios · dueño postgres · con RLS · anon: nada
tabla public.family_cost_scenarios · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.family_cost_settings · dueño postgres · con RLS · anon: nada
tabla public.family_cost_settings · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.family_notes · dueño postgres · con RLS · anon: nada
tabla public.family_notes · dueño postgres · con RLS · authenticated: SELECT, INSERT, DELETE
tabla public.family_policies · dueño postgres · con RLS · anon: nada
tabla public.family_policies · dueño postgres · con RLS · authenticated: SELECT
tabla public.feature_flags · dueño postgres · con RLS · anon: SELECT
tabla public.feature_flags · dueño postgres · con RLS · authenticated: SELECT
tabla public.guardian_attestations · dueño postgres · con RLS · anon: nada
tabla public.guardian_attestations · dueño postgres · con RLS · authenticated: SELECT
tabla public.info_requests · dueño postgres · con RLS · anon: nada
tabla public.info_requests · dueño postgres · con RLS · authenticated: SELECT, INSERT
tabla public.institution_claims · dueño postgres · con RLS · anon: nada
tabla public.institution_claims · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE(review_note, status)
tabla public.institution_programs · dueño postgres · con RLS · anon: SELECT
tabla public.institution_programs · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.institutions · dueño postgres · con RLS · anon: SELECT
tabla public.institutions · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.match_signals · dueño postgres · con RLS · anon: nada
tabla public.match_signals · dueño postgres · con RLS · authenticated: SELECT, INSERT
tabla public.metric_definitions · dueño postgres · con RLS · anon: nada
tabla public.metric_definitions · dueño postgres · con RLS · authenticated: SELECT
tabla public.moderation_actions · dueño postgres · con RLS · anon: nada
tabla public.moderation_actions · dueño postgres · con RLS · authenticated: SELECT
tabla public.moderation_appeals · dueño postgres · con RLS · anon: nada
tabla public.moderation_appeals · dueño postgres · con RLS · authenticated: SELECT
tabla public.news_posts · dueño postgres · con RLS · anon: SELECT
tabla public.news_posts · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.notification_preferences · dueño postgres · con RLS · anon: nada
tabla public.notification_preferences · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.notifications · dueño postgres · con RLS · anon: nada
tabla public.notifications · dueño postgres · con RLS · authenticated: SELECT, UPDATE, DELETE
tabla public.onboarding_checklist_state · dueño postgres · con RLS · anon: nada
tabla public.onboarding_checklist_state · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.opportunities · dueño postgres · con RLS · anon: SELECT(aid_amount_usd, aid_kind, annual_cost_usd, created_at, deadline, description, division, english_required, financial_source, graduation_years, id, is_reviewed, location, min_gpa_4, organization_id, places, position_ids, published_at, sport_id, start_term, status, title, type, updated_at)
tabla public.opportunities · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.opportunity_attendance · dueño postgres · con RLS · anon: nada
tabla public.opportunity_attendance · dueño postgres · con RLS · authenticated: SELECT
tabla public.opportunity_cost_components · dueño postgres · con RLS · anon: SELECT
tabla public.opportunity_cost_components · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.opportunity_invitations · dueño postgres · con RLS · anon: nada
tabla public.opportunity_invitations · dueño postgres · con RLS · authenticated: SELECT
tabla public.opportunity_outcomes · dueño postgres · con RLS · anon: nada
tabla public.opportunity_outcomes · dueño postgres · con RLS · authenticated: SELECT
tabla public.opportunity_questions · dueño postgres · con RLS · anon: SELECT(answer, answered_at, body, created_at, id, opportunity_id)
tabla public.opportunity_questions · dueño postgres · con RLS · authenticated: SELECT(answer, answered_at, body, created_at, id, opportunity_id), INSERT(body, opportunity_id), UPDATE(answer)
tabla public.opportunity_registration_events · dueño postgres · con RLS · anon: nada
tabla public.opportunity_registration_events · dueño postgres · con RLS · authenticated: SELECT
tabla public.opportunity_registrations · dueño postgres · con RLS · anon: nada
tabla public.opportunity_registrations · dueño postgres · con RLS · authenticated: SELECT
tabla public.opportunity_required_materials · dueño postgres · con RLS · anon: SELECT
tabla public.opportunity_required_materials · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.opportunity_requirements · dueño postgres · con RLS · anon: SELECT
tabla public.opportunity_requirements · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.org_activity · dueño postgres · con RLS · anon: nada
tabla public.org_activity · dueño postgres · con RLS · authenticated: SELECT
tabla public.org_assignment_log · dueño postgres · con RLS · anon: nada
tabla public.org_assignment_log · dueño postgres · con RLS · authenticated: SELECT
tabla public.org_candidates · dueño postgres · con RLS · anon: nada
tabla public.org_candidates · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE
tabla public.org_labels · dueño postgres · con RLS · anon: nada
tabla public.org_labels · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.org_notes · dueño postgres · con RLS · anon: nada
tabla public.org_notes · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE(body, deleted_at, shortlist_id), DELETE
tabla public.org_programs · dueño postgres · con RLS · anon: nada
tabla public.org_programs · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.org_saved_searches · dueño postgres · con RLS · anon: nada
tabla public.org_saved_searches · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.org_shortlist_member_labels · dueño postgres · con RLS · anon: nada
tabla public.org_shortlist_member_labels · dueño postgres · con RLS · authenticated: SELECT, INSERT, DELETE
tabla public.org_shortlist_members · dueño postgres · con RLS · anon: nada
tabla public.org_shortlist_members · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.org_shortlists · dueño postgres · con RLS · anon: nada
tabla public.org_shortlists · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE
tabla public.org_tasks · dueño postgres · con RLS · anon: nada
tabla public.org_tasks · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.org_teams · dueño postgres · con RLS · anon: nada
tabla public.org_teams · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE
tabla public.organization_domains · dueño postgres · con RLS · anon: nada
tabla public.organization_domains · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE
tabla public.organization_invitations · dueño postgres · con RLS · anon: nada
tabla public.organization_invitations · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.organization_members · dueño postgres · con RLS · anon: nada
tabla public.organization_members · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.organization_membership_records · dueño postgres · con RLS · anon: nada
tabla public.organization_membership_records · dueño postgres · con RLS · authenticated: SELECT
tabla public.organizations · dueño postgres · con RLS · anon: SELECT(annual_cost_usd, city, conference, cost_source_url, country, created_at, description, division, id, institution_id, international_support, logo_url, name, requester_email_domain, sport_ids, state, type, updated_at, verification_status, verified_at, website)
tabla public.organizations · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.outreach_contacts · dueño postgres · con RLS · anon: nada
tabla public.outreach_contacts · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.outreach_events · dueño postgres · con RLS · anon: nada
tabla public.outreach_events · dueño postgres · con RLS · authenticated: SELECT, INSERT
tabla public.outreach_suppressions · dueño postgres · con RLS · anon: nada
tabla public.outreach_suppressions · dueño postgres · con RLS · authenticated: nada
tabla public.parent_athlete_links · dueño postgres · con RLS · anon: nada
tabla public.parent_athlete_links · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.passport_field_policies · dueño postgres · con RLS · anon: nada
tabla public.passport_field_policies · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.passport_views · dueño postgres · con RLS · anon: nada
tabla public.passport_views · dueño postgres · con RLS · authenticated: nada
tabla public.payment_requirements · dueño postgres · con RLS · anon: nada
tabla public.payment_requirements · dueño postgres · con RLS · authenticated: SELECT
tabla public.pipeline_contacts · dueño postgres · con RLS · anon: nada
tabla public.pipeline_contacts · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.pipeline_events · dueño postgres · con RLS · anon: nada
tabla public.pipeline_events · dueño postgres · con RLS · authenticated: SELECT, INSERT, DELETE
tabla public.pipeline_tasks · dueño postgres · con RLS · anon: nada
tabla public.pipeline_tasks · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.plan_catalog · dueño postgres · con RLS · anon: SELECT
tabla public.plan_catalog · dueño postgres · con RLS · authenticated: SELECT
tabla public.private_profile_data · dueño postgres · con RLS · anon: nada
tabla public.private_profile_data · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.process_documents · dueño postgres · con RLS · anon: nada
tabla public.process_documents · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.product_events · dueño postgres · con RLS · anon: nada
tabla public.product_events · dueño postgres · con RLS · authenticated: SELECT
tabla public.professional_credentials · dueño postgres · con RLS · anon: nada
tabla public.professional_credentials · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.profiles · dueño postgres · con RLS · anon: SELECT
tabla public.profiles · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.program_enrollments · dueño postgres · con RLS · anon: nada
tabla public.program_enrollments · dueño postgres · con RLS · authenticated: SELECT
tabla public.program_memberships · dueño postgres · con RLS · anon: nada
tabla public.program_memberships · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE
tabla public.rate_limit_events · dueño postgres · con RLS · anon: nada
tabla public.rate_limit_events · dueño postgres · con RLS · authenticated: nada
tabla public.recruiting_case_activities · dueño postgres · con RLS · anon: nada
tabla public.recruiting_case_activities · dueño postgres · con RLS · authenticated: SELECT, INSERT, DELETE
tabla public.recruiting_case_tasks · dueño postgres · con RLS · anon: nada
tabla public.recruiting_case_tasks · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.recruiting_cases · dueño postgres · con RLS · anon: nada
tabla public.recruiting_cases · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE
tabla public.recruiting_link_views · dueño postgres · con RLS · anon: nada
tabla public.recruiting_link_views · dueño postgres · con RLS · authenticated: SELECT
tabla public.recruiting_links · dueño postgres · con RLS · anon: nada
tabla public.recruiting_links · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE
tabla public.recruiting_needs · dueño postgres · con RLS · anon: nada
tabla public.recruiting_needs · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.referral_codes · dueño postgres · con RLS · anon: nada
tabla public.referral_codes · dueño postgres · con RLS · authenticated: SELECT
tabla public.referrals · dueño postgres · con RLS · anon: nada
tabla public.referrals · dueño postgres · con RLS · authenticated: SELECT
tabla public.representation_agreements · dueño postgres · con RLS · anon: nada
tabla public.representation_agreements · dueño postgres · con RLS · authenticated: SELECT
tabla public.representation_assignments · dueño postgres · con RLS · anon: nada
tabla public.representation_assignments · dueño postgres · con RLS · authenticated: SELECT
tabla public.representation_conflicts · dueño postgres · con RLS · anon: nada
tabla public.representation_conflicts · dueño postgres · con RLS · authenticated: SELECT
tabla public.representation_coverage · dueño postgres · con RLS · anon: nada
tabla public.representation_coverage · dueño postgres · con RLS · authenticated: SELECT
tabla public.representation_fee_attestations · dueño postgres · con RLS · anon: nada
tabla public.representation_fee_attestations · dueño postgres · con RLS · authenticated: SELECT
tabla public.representation_invitations · dueño postgres · con RLS · anon: nada
tabla public.representation_invitations · dueño postgres · con RLS · authenticated: SELECT
tabla public.representation_permissions · dueño postgres · con RLS · anon: nada
tabla public.representation_permissions · dueño postgres · con RLS · authenticated: SELECT
tabla public.safety_case_events · dueño postgres · con RLS · anon: nada
tabla public.safety_case_events · dueño postgres · con RLS · authenticated: SELECT
tabla public.safety_cases · dueño postgres · con RLS · anon: nada
tabla public.safety_cases · dueño postgres · con RLS · authenticated: SELECT
tabla public.saved_athletes · dueño postgres · con RLS · anon: nada
tabla public.saved_athletes · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.saved_items · dueño postgres · con RLS · anon: nada
tabla public.saved_items · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.saved_searches · dueño postgres · con RLS · anon: nada
tabla public.saved_searches · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.seat_assignments · dueño postgres · con RLS · anon: nada
tabla public.seat_assignments · dueño postgres · con RLS · authenticated: SELECT
tabla public.service_requests · dueño postgres · con RLS · anon: nada
tabla public.service_requests · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE
tabla public.shortlist_access · dueño postgres · con RLS · anon: nada
tabla public.shortlist_access · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.showcase_entries · dueño postgres · con RLS · anon: nada
tabla public.showcase_entries · dueño postgres · con RLS · authenticated: SELECT, INSERT, DELETE
tabla public.showcase_events · dueño postgres · con RLS · anon: SELECT
tabla public.showcase_events · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.sport_positions · dueño postgres · con RLS · anon: SELECT
tabla public.sport_positions · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.sport_stat_definitions · dueño postgres · con RLS · anon: SELECT
tabla public.sport_stat_definitions · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.sports · dueño postgres · con RLS · anon: SELECT
tabla public.sports · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.sports_seasons · dueño postgres · con RLS · anon: SELECT
tabla public.sports_seasons · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.stripe_events · dueño postgres · con RLS · anon: nada
tabla public.stripe_events · dueño postgres · con RLS · authenticated: nada
tabla public.subscriptions · dueño postgres · con RLS · anon: nada
tabla public.subscriptions · dueño postgres · con RLS · authenticated: SELECT
tabla public.support_case_notes · dueño postgres · con RLS · anon: nada
tabla public.support_case_notes · dueño postgres · con RLS · authenticated: SELECT
tabla public.support_cases · dueño postgres · con RLS · anon: nada
tabla public.support_cases · dueño postgres · con RLS · authenticated: SELECT, INSERT
tabla public.territory_regions · dueño postgres · con RLS · anon: SELECT
tabla public.territory_regions · dueño postgres · con RLS · authenticated: SELECT
tabla public.trial_details · dueño postgres · con RLS · anon: SELECT
tabla public.trial_details · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.usage_counters · dueño postgres · con RLS · anon: nada
tabla public.usage_counters · dueño postgres · con RLS · authenticated: SELECT
tabla public.user_blocks · dueño postgres · con RLS · anon: nada
tabla public.user_blocks · dueño postgres · con RLS · authenticated: SELECT, INSERT, DELETE
tabla public.user_feedback · dueño postgres · con RLS · anon: nada
tabla public.user_feedback · dueño postgres · con RLS · authenticated: SELECT, INSERT
tabla public.user_roles · dueño postgres · con RLS · anon: nada
tabla public.user_roles · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
tabla public.verification_checks · dueño postgres · con RLS · anon: nada
tabla public.verification_checks · dueño postgres · con RLS · authenticated: SELECT
tabla public.verification_decisions · dueño postgres · con RLS · anon: nada
tabla public.verification_decisions · dueño postgres · con RLS · authenticated: SELECT
tabla public.verification_evidence · dueño postgres · con RLS · anon: nada
tabla public.verification_evidence · dueño postgres · con RLS · authenticated: SELECT, INSERT
tabla public.verification_requests · dueño postgres · con RLS · anon: nada
tabla public.verification_requests · dueño postgres · con RLS · authenticated: SELECT
tabla public.waitlist_attempts · dueño postgres · con RLS · anon: nada
tabla public.waitlist_attempts · dueño postgres · con RLS · authenticated: nada
tabla public.waitlist_leads · dueño postgres · con RLS · anon: nada
tabla public.waitlist_leads · dueño postgres · con RLS · authenticated: SELECT
tabla public.waitlist_tokens · dueño postgres · con RLS · anon: nada
tabla public.waitlist_tokens · dueño postgres · con RLS · authenticated: nada
tabla storage.buckets · dueño postgres · con RLS · anon: SELECT
tabla storage.buckets · dueño postgres · con RLS · authenticated: SELECT
tabla storage.objects · dueño postgres · con RLS · anon: SELECT, INSERT, UPDATE, DELETE
tabla storage.objects · dueño postgres · con RLS · authenticated: SELECT, INSERT, UPDATE, DELETE
trigger auth.users «on_auth_user_created» · activo · AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user()
trigger public.academy_attempts «guard_academy_attempt» · activo · BEFORE INSERT ON public.academy_attempts FOR EACH ROW EXECUTE FUNCTION guard_academy_attempt()
trigger public.academy_program_details «guard_academy_details» · activo · BEFORE INSERT OR UPDATE ON public.academy_program_details FOR EACH ROW EXECUTE FUNCTION guard_opportunity_specialization()
trigger public.agency_athlete_invites «guard_plan_athletes» · activo · BEFORE INSERT ON public.agency_athlete_invites FOR EACH ROW EXECUTE FUNCTION guard_plan_athletes()
trigger public.agency_athlete_notes «guard_agency_note» · activo · BEFORE INSERT OR UPDATE ON public.agency_athlete_notes FOR EACH ROW EXECUTE FUNCTION guard_agency_note()
trigger public.agent_representations «audit_agent_representation» · activo · AFTER INSERT OR UPDATE ON public.agent_representations FOR EACH ROW EXECUTE FUNCTION audit_agent_representation()
trigger public.agent_representations «enforce_flag» · activo · BEFORE INSERT ON public.agent_representations FOR EACH ROW EXECUTE FUNCTION enforce_flag_rpc('representation_requests')
trigger public.agent_representations «enforce_safety» · activo · BEFORE INSERT ON public.agent_representations FOR EACH ROW EXECUTE FUNCTION enforce_safety('representation', '60', '1 day')
trigger public.agent_representations «guard_agent_representation» · activo · BEFORE INSERT OR UPDATE ON public.agent_representations FOR EACH ROW EXECUTE FUNCTION guard_agent_representation()
trigger public.agent_representations «guard_plan_athletes» · activo · BEFORE INSERT ON public.agent_representations FOR EACH ROW EXECUTE FUNCTION guard_plan_athletes()
trigger public.ai_conversations «guard_ai_conversation» · activo · BEFORE INSERT ON public.ai_conversations FOR EACH ROW EXECUTE FUNCTION guard_ai_conversation()
trigger public.ai_messages «guard_ai_message» · activo · BEFORE INSERT ON public.ai_messages FOR EACH ROW EXECUTE FUNCTION guard_ai_message()
trigger public.ai_preferences «ai_history_off» · activo · BEFORE UPDATE ON public.ai_preferences FOR EACH ROW EXECUTE FUNCTION ai_history_off()
trigger public.application_status_history «status_history_immutable» · activo · BEFORE DELETE OR UPDATE ON public.application_status_history FOR EACH ROW EXECUTE FUNCTION guard_evidence_record('{changed_by}', '{applications}', '{application_id}')
trigger public.applications «a_application_set_tenant» · activo · BEFORE INSERT OR UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION application_set_tenant()
trigger public.applications «candidate_from_application» · activo · AFTER INSERT ON public.applications FOR EACH ROW EXECUTE FUNCTION candidate_from_application()
trigger public.applications «family_notify_application_status» · activo · AFTER UPDATE OF status ON public.applications FOR EACH ROW EXECUTE FUNCTION family_notify_application_status()
trigger public.applications «guard_application_participation» · activo · BEFORE UPDATE OF status ON public.applications FOR EACH ROW EXECUTE FUNCTION guard_application_participation()
trigger public.applications «guard_application» · activo · BEFORE INSERT OR UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION guard_application()
trigger public.applications «log_application_status» · activo · AFTER INSERT OR UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION log_application_status()
trigger public.applications «notify_application_status» · activo · AFTER UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION notify_application_status()
trigger public.applications «pipeline_from_application» · activo · AFTER INSERT OR UPDATE OF status ON public.applications FOR EACH ROW EXECUTE FUNCTION pipeline_from_application()
trigger public.applications «t_apps_updated» · activo · BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.athlete_academics «t_academics_updated» · activo · BEFORE UPDATE ON public.athlete_academics FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.athlete_academics «t_guard_academic_sources» · activo · BEFORE INSERT OR UPDATE ON public.athlete_academics FOR EACH ROW EXECUTE FUNCTION guard_academic_sources()
trigger public.athlete_documents «guard_document_expiry» · activo · BEFORE INSERT OR UPDATE ON public.athlete_documents FOR EACH ROW EXECUTE FUNCTION guard_document_expiry()
trigger public.athlete_finances «t_finances_updated» · activo · BEFORE UPDATE ON public.athlete_finances FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.athlete_goals «t_goals_updated» · activo · BEFORE UPDATE ON public.athlete_goals FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.athlete_offers «family_notify_offer» · activo · AFTER INSERT ON public.athlete_offers FOR EACH ROW EXECUTE FUNCTION family_notify_offer()
trigger public.athlete_offers «guard_offer_source» · activo · BEFORE INSERT OR UPDATE ON public.athlete_offers FOR EACH ROW EXECUTE FUNCTION guard_offer_source()
trigger public.athlete_offers «limit_athlete_offers» · activo · BEFORE INSERT ON public.athlete_offers FOR EACH ROW EXECUTE FUNCTION limit_athlete_offers()
trigger public.athlete_offers «pipeline_from_offer» · activo · AFTER INSERT ON public.athlete_offers FOR EACH ROW EXECUTE FUNCTION pipeline_from_offer()
trigger public.athlete_profiles «t_athlete_updated» · activo · BEFORE UPDATE ON public.athlete_profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.athlete_profiles «t_guard_minor_visibility» · activo · BEFORE INSERT OR UPDATE ON public.athlete_profiles FOR EACH ROW EXECUTE FUNCTION guard_minor_visibility()
trigger public.athlete_task_state «stamp_task_state» · activo · BEFORE INSERT OR UPDATE ON public.athlete_task_state FOR EACH ROW EXECUTE FUNCTION stamp_task_state()
trigger public.athlete_updates «guard_athlete_update» · activo · BEFORE INSERT ON public.athlete_updates FOR EACH ROW EXECUTE FUNCTION guard_athlete_update()
trigger public.athlete_videos «t_guard_athlete_videos» · activo · BEFORE INSERT ON public.athlete_videos FOR EACH ROW EXECUTE FUNCTION guard_athlete_videos()
trigger public.audit_logs «audit_immutable» · activo · BEFORE DELETE OR UPDATE ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION guard_evidence_record('{actor_id,organization_id}', '', '')
trigger public.automation_settings «audit_automation_settings» · activo · AFTER INSERT OR UPDATE ON public.automation_settings FOR EACH ROW EXECUTE FUNCTION audit_automation_settings()
trigger public.automation_settings «guard_automation_settings» · activo · BEFORE INSERT OR UPDATE ON public.automation_settings FOR EACH ROW EXECUTE FUNCTION guard_automation_settings()
trigger public.billing_ledger «ledger_append_only» · activo · BEFORE DELETE OR UPDATE ON public.billing_ledger FOR EACH ROW EXECUTE FUNCTION ledger_append_only()
trigger public.brand_campaigns «audit_campaign» · activo · AFTER UPDATE ON public.brand_campaigns FOR EACH ROW EXECUTE FUNCTION audit_campaign_status()
trigger public.brand_campaigns «guard_brand_campaign» · activo · BEFORE INSERT OR UPDATE ON public.brand_campaigns FOR EACH ROW EXECUTE FUNCTION guard_brand_campaign()
trigger public.brand_campaigns «t_campaigns_updated» · activo · BEFORE UPDATE ON public.brand_campaigns FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.campaign_applications «enforce_safety» · activo · BEFORE INSERT ON public.campaign_applications FOR EACH ROW EXECUTE FUNCTION enforce_safety('applications', '30', '1 day')
trigger public.campaign_applications «guard_campaign_application» · activo · BEFORE INSERT OR UPDATE ON public.campaign_applications FOR EACH ROW EXECUTE FUNCTION guard_campaign_application()
trigger public.campaign_applications «t_campaign_apps_updated» · activo · BEFORE UPDATE ON public.campaign_applications FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.campaign_deliverable_submissions «guard_brand_rpc_only» · activo · BEFORE INSERT OR DELETE OR UPDATE ON public.campaign_deliverable_submissions FOR EACH ROW EXECUTE FUNCTION guard_brand_rpc_only()
trigger public.campaign_deliverables «guard_brand_rpc_only» · activo · BEFORE INSERT OR DELETE OR UPDATE ON public.campaign_deliverables FOR EACH ROW EXECUTE FUNCTION guard_brand_rpc_only()
trigger public.campaign_offer_components «guard_brand_rpc_only» · activo · BEFORE INSERT OR DELETE OR UPDATE ON public.campaign_offer_components FOR EACH ROW EXECUTE FUNCTION guard_brand_rpc_only()
trigger public.campaign_offers «enforce_flag» · activo · BEFORE INSERT ON public.campaign_offers FOR EACH ROW EXECUTE FUNCTION enforce_flag_rpc('brand_offers')
trigger public.campaign_offers «enforce_safety» · activo · BEFORE INSERT ON public.campaign_offers FOR EACH ROW EXECUTE FUNCTION enforce_safety('offers', '50', '1 day')
trigger public.campaign_offers «guard_brand_rpc_only» · activo · BEFORE INSERT OR DELETE OR UPDATE ON public.campaign_offers FOR EACH ROW EXECUTE FUNCTION guard_brand_rpc_only()
trigger public.club_recommendations «club_recommendations_guard» · activo · BEFORE INSERT OR UPDATE ON public.club_recommendations FOR EACH ROW EXECUTE FUNCTION guard_club_recommendation()
trigger public.club_roster «guard_club_roster» · activo · BEFORE UPDATE ON public.club_roster FOR EACH ROW EXECUTE FUNCTION guard_club_roster()
trigger public.consents «consents_immutable» · activo · BEFORE DELETE OR UPDATE ON public.consents FOR EACH ROW EXECUTE FUNCTION guard_evidence_record('{guardian_id}', '{profiles}', '{user_id}')
trigger public.consents «guard_guardian_consent» · activo · BEFORE INSERT ON public.consents FOR EACH ROW EXECUTE FUNCTION guard_guardian_consent()
trigger public.consents «on_consent_recorded» · activo · AFTER INSERT ON public.consents FOR EACH ROW EXECUTE FUNCTION on_consent_recorded()
trigger public.contact_messages «contact_messages_alert» · activo · AFTER INSERT ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION alert_new_message()
trigger public.contact_messages «contact_messages_immutable» · activo · BEFORE DELETE OR UPDATE ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION guard_evidence_record('{}', '{profiles,contact_requests}', '{sender_id,request_id}')
trigger public.contact_messages «enforce_flag» · activo · BEFORE INSERT ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION enforce_flag('messaging')
trigger public.contact_messages «enforce_safety» · activo · BEFORE INSERT ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION enforce_safety('messaging', '120', '1 hour')
trigger public.contact_messages «guard_contact_frozen» · activo · BEFORE INSERT ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION guard_contact_frozen()
trigger public.contact_messages «guard_contact_message» · activo · BEFORE INSERT ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION guard_contact_message()
trigger public.contact_requests «enforce_flag» · activo · BEFORE INSERT ON public.contact_requests FOR EACH ROW EXECUTE FUNCTION enforce_flag('contact_requests')
trigger public.contact_requests «enforce_safety» · activo · BEFORE INSERT ON public.contact_requests FOR EACH ROW EXECUTE FUNCTION enforce_safety('contact', '20', '1 day')
trigger public.contact_requests «guard_agency_contact_authority» · activo · BEFORE INSERT ON public.contact_requests FOR EACH ROW EXECUTE FUNCTION guard_agency_contact_authority()
trigger public.contact_requests «guard_contact_request_reviewed_org» · activo · BEFORE INSERT ON public.contact_requests FOR EACH ROW EXECUTE FUNCTION guard_contact_request_reviewed_org()
trigger public.contact_requests «guard_contact_request» · activo · BEFORE INSERT OR UPDATE ON public.contact_requests FOR EACH ROW EXECUTE FUNCTION guard_contact_request()
trigger public.contact_requests «guard_guardian_contact_approval» · activo · BEFORE UPDATE ON public.contact_requests FOR EACH ROW EXECUTE FUNCTION guard_guardian_contact_approval()
trigger public.contact_requests «notify_contact_request» · activo · AFTER INSERT OR UPDATE ON public.contact_requests FOR EACH ROW EXECUTE FUNCTION notify_contact_request()
trigger public.content_reports «auto_protect_on_report» · activo · AFTER INSERT ON public.content_reports FOR EACH ROW EXECUTE FUNCTION auto_protect_on_report()
trigger public.content_reports «content_report_history» · activo · AFTER INSERT OR UPDATE OF status, case_id ON public.content_reports FOR EACH ROW EXECUTE FUNCTION content_report_history()
trigger public.content_reports «guard_content_report» · activo · BEFORE INSERT OR UPDATE ON public.content_reports FOR EACH ROW EXECUTE FUNCTION guard_content_report()
trigger public.content_reports «limit_reports» · activo · BEFORE INSERT ON public.content_reports FOR EACH ROW EXECUTE FUNCTION limit_reports()
trigger public.content_reports «zz_content_report_agent_priority» · activo · BEFORE INSERT ON public.content_reports FOR EACH ROW EXECUTE FUNCTION content_report_agent_priority()
trigger public.cookie_consent_logs «cookie_logs_immutable» · activo · BEFORE DELETE OR UPDATE ON public.cookie_consent_logs FOR EACH ROW EXECUTE FUNCTION guard_evidence_record('{user_id}', '', '')
trigger public.document_access_grants «guard_document_grant» · activo · BEFORE INSERT OR UPDATE ON public.document_access_grants FOR EACH ROW EXECUTE FUNCTION guard_document_grant()
trigger public.family_cost_scenarios «guard_cost_scenario» · activo · BEFORE UPDATE ON public.family_cost_scenarios FOR EACH ROW EXECUTE FUNCTION guard_cost_scenario()
trigger public.family_cost_scenarios «t_family_cost_scenarios_updated» · activo · BEFORE UPDATE ON public.family_cost_scenarios FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.family_cost_settings «stamp_family_cost_settings» · activo · BEFORE INSERT OR UPDATE ON public.family_cost_settings FOR EACH ROW EXECUTE FUNCTION stamp_family_cost_settings()
trigger public.info_requests «guard_info_request» · activo · BEFORE INSERT ON public.info_requests FOR EACH ROW EXECUTE FUNCTION guard_info_request()
trigger public.info_requests «guard_minor_org_reviewed» · activo · BEFORE INSERT ON public.info_requests FOR EACH ROW EXECUTE FUNCTION guard_minor_org_reviewed()
trigger public.institution_claims «t_guard_institution_claim» · activo · BEFORE INSERT OR UPDATE ON public.institution_claims FOR EACH ROW EXECUTE FUNCTION guard_institution_claim()
trigger public.institution_programs «t_guard_institution_program» · activo · BEFORE INSERT OR UPDATE ON public.institution_programs FOR EACH ROW EXECUTE FUNCTION guard_institution_program()
trigger public.institution_programs «t_programs_updated» · activo · BEFORE UPDATE ON public.institution_programs FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.institution_programs «t_sync_institution_sports» · activo · AFTER INSERT OR DELETE OR UPDATE ON public.institution_programs FOR EACH ROW EXECUTE FUNCTION sync_institution_sports()
trigger public.institutions «guard_institution» · activo · BEFORE UPDATE ON public.institutions FOR EACH ROW EXECUTE FUNCTION guard_institution()
trigger public.institutions «t_institutions_updated» · activo · BEFORE UPDATE ON public.institutions FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.institutions «t_stamp_institution_athletics» · activo · BEFORE UPDATE ON public.institutions FOR EACH ROW EXECUTE FUNCTION stamp_institution_athletics()
trigger public.news_posts «guard_news_post» · activo · BEFORE INSERT OR UPDATE ON public.news_posts FOR EACH ROW EXECUTE FUNCTION guard_news_post()
trigger public.notifications «guard_notification_update» · activo · BEFORE UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION guard_notification_update()
trigger public.opportunities «audit_opportunity» · activo · AFTER UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION audit_opportunity_status()
trigger public.opportunities «enforce_publishing» · activo · BEFORE INSERT OR UPDATE OF status ON public.opportunities FOR EACH ROW EXECUTE FUNCTION enforce_publishing()
trigger public.opportunities «guard_opportunity_core» · activo · BEFORE INSERT OR UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION guard_opportunity_core()
trigger public.opportunities «guard_opportunity_publishable» · activo · AFTER INSERT OR UPDATE OF status ON public.opportunities FOR EACH ROW EXECUTE FUNCTION guard_opportunity_publishable()
trigger public.opportunities «guard_opportunity_status» · activo · BEFORE INSERT OR UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION guard_opportunity_status()
trigger public.opportunities «log_opportunity_status» · activo · AFTER UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION log_opportunity_status()
trigger public.opportunities «opportunities_match_alert» · activo · AFTER INSERT OR UPDATE OF status ON public.opportunities FOR EACH ROW EXECUTE FUNCTION alert_opportunity_match()
trigger public.opportunities «t_notify_saved_institution_followers» · activo · AFTER INSERT OR UPDATE OF status ON public.opportunities FOR EACH ROW EXECUTE FUNCTION notify_saved_institution_followers()
trigger public.opportunities «t_opps_updated» · activo · BEFORE UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.opportunities «zz_auto_publish_opportunity» · activo · BEFORE INSERT OR UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION auto_publish_opportunity()
trigger public.opportunity_invitations «guard_minor_org_reviewed» · activo · BEFORE INSERT ON public.opportunity_invitations FOR EACH ROW EXECUTE FUNCTION guard_minor_org_reviewed()
trigger public.opportunity_questions «opportunity_questions_guard» · activo · BEFORE INSERT OR UPDATE ON public.opportunity_questions FOR EACH ROW EXECUTE FUNCTION guard_opportunity_question()
trigger public.org_activity «org_activity_immutable» · activo · BEFORE DELETE OR UPDATE ON public.org_activity FOR EACH ROW EXECUTE FUNCTION guard_org_activity()
trigger public.org_candidates «aa_identity_immutable» · activo · BEFORE UPDATE ON public.org_candidates FOR EACH ROW EXECUTE FUNCTION guard_identity_immutable('organization_id', 'athlete_id', 'created_by', 'created_at')
trigger public.org_candidates «guard_assignment_cand» · activo · BEFORE UPDATE ON public.org_candidates FOR EACH ROW EXECUTE FUNCTION guard_assignment()
trigger public.org_candidates «guard_org_candidate» · activo · BEFORE INSERT OR UPDATE ON public.org_candidates FOR EACH ROW EXECUTE FUNCTION guard_org_candidate()
trigger public.org_candidates «t_candidates_updated» · activo · BEFORE UPDATE ON public.org_candidates FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.org_notes «guard_note_content» · activo · BEFORE INSERT ON public.org_notes FOR EACH ROW EXECUTE FUNCTION guard_note_content()
trigger public.org_notes «log_org_note» · activo · AFTER INSERT ON public.org_notes FOR EACH ROW EXECUTE FUNCTION log_org_note()
trigger public.org_notes «mark_note_edited» · activo · BEFORE UPDATE ON public.org_notes FOR EACH ROW EXECUTE FUNCTION mark_note_edited()
trigger public.org_saved_searches «t_oss_updated» · activo · BEFORE UPDATE ON public.org_saved_searches FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.org_shortlist_members «aa_identity_immutable» · activo · BEFORE UPDATE ON public.org_shortlist_members FOR EACH ROW EXECUTE FUNCTION guard_identity_immutable('shortlist_id', 'organization_id', 'athlete_id', 'added_by', 'added_at')
trigger public.org_shortlist_members «guard_assignment_slm» · activo · BEFORE UPDATE ON public.org_shortlist_members FOR EACH ROW EXECUTE FUNCTION guard_assignment()
trigger public.org_shortlist_members «guard_minor_org_reviewed» · activo · BEFORE INSERT ON public.org_shortlist_members FOR EACH ROW EXECUTE FUNCTION guard_minor_org_reviewed()
trigger public.org_shortlist_members «log_shortlist_member» · activo · BEFORE INSERT OR DELETE OR UPDATE ON public.org_shortlist_members FOR EACH ROW EXECUTE FUNCTION log_shortlist_member()
trigger public.org_shortlists «aa_identity_immutable» · activo · BEFORE UPDATE ON public.org_shortlists FOR EACH ROW EXECUTE FUNCTION guard_identity_immutable('organization_id')
trigger public.org_shortlists «t_shortlists_updated» · activo · BEFORE UPDATE ON public.org_shortlists FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.org_tasks «guard_org_task» · activo · BEFORE INSERT OR UPDATE ON public.org_tasks FOR EACH ROW EXECUTE FUNCTION guard_org_task()
trigger public.organization_domains «guard_org_domain» · activo · BEFORE INSERT OR UPDATE ON public.organization_domains FOR EACH ROW EXECUTE FUNCTION guard_org_domain()
trigger public.organization_members «end_assignments_on_member_exit» · activo · AFTER DELETE ON public.organization_members FOR EACH ROW EXECUTE FUNCTION end_assignments_on_member_exit()
trigger public.organization_members «guard_member_teams» · activo · BEFORE INSERT OR UPDATE OF team_scope, team_ids ON public.organization_members FOR EACH ROW EXECUTE FUNCTION guard_member_teams()
trigger public.organization_members «guard_member_verification» · activo · BEFORE INSERT OR UPDATE ON public.organization_members FOR EACH ROW EXECUTE FUNCTION guard_member_verification()
trigger public.organization_members «guard_org_member» · activo · BEFORE INSERT OR DELETE OR UPDATE ON public.organization_members FOR EACH ROW EXECUTE FUNCTION guard_org_member()
trigger public.organization_members «guard_plan_seats» · activo · BEFORE INSERT ON public.organization_members FOR EACH ROW EXECUTE FUNCTION guard_plan_seats()
trigger public.organization_members «member_program_scope» · activo · BEFORE UPDATE ON public.organization_members FOR EACH ROW EXECUTE FUNCTION member_program_scope()
trigger public.organization_members «on_org_member_changed» · activo · AFTER INSERT OR UPDATE ON public.organization_members FOR EACH ROW EXECUTE FUNCTION on_org_member_changed()
trigger public.organization_members «on_org_member_removed» · activo · AFTER DELETE ON public.organization_members FOR EACH ROW EXECUTE FUNCTION on_org_member_removed()
trigger public.organization_members «record_membership_exit» · activo · AFTER DELETE ON public.organization_members FOR EACH ROW EXECUTE FUNCTION record_membership_exit()
trigger public.organization_members «release_seat_on_member_exit» · activo · AFTER DELETE ON public.organization_members FOR EACH ROW EXECUTE FUNCTION release_seat_on_member_exit()
trigger public.organizations «audit_org» · activo · AFTER UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION audit_organization_verification()
trigger public.organizations «guard_org_duplicate» · activo · BEFORE INSERT ON public.organizations FOR EACH ROW EXECUTE FUNCTION guard_org_duplicate()
trigger public.organizations «guard_org_institution» · activo · BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION guard_org_institution()
trigger public.organizations «guard_org_verification» · activo · BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION guard_org_verification()
trigger public.organizations «notify_org_verification» · activo · AFTER UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION notify_org_verification()
trigger public.organizations «on_organization_created» · activo · AFTER INSERT ON public.organizations FOR EACH ROW EXECUTE FUNCTION handle_new_organization()
trigger public.organizations «t_orgs_updated» · activo · BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.organizations «zz_auto_verify_organization» · activo · AFTER INSERT OR UPDATE OF verification_status ON public.organizations FOR EACH ROW EXECUTE FUNCTION auto_verify_organization()
trigger public.outreach_contacts «outreach_contacts_guard» · activo · BEFORE INSERT OR UPDATE ON public.outreach_contacts FOR EACH ROW EXECUTE FUNCTION guard_outreach_contact()
trigger public.parent_athlete_links «audit_family_link» · activo · AFTER UPDATE ON public.parent_athlete_links FOR EACH ROW EXECUTE FUNCTION audit_family_link()
trigger public.parent_athlete_links «family_link_notify_change» · activo · AFTER UPDATE ON public.parent_athlete_links FOR EACH ROW EXECUTE FUNCTION family_link_notify_change()
trigger public.parent_athlete_links «guard_family_link» · activo · BEFORE UPDATE ON public.parent_athlete_links FOR EACH ROW EXECUTE FUNCTION guard_family_link()
trigger public.parent_athlete_links «guard_guardian_adult» · activo · BEFORE INSERT OR UPDATE ON public.parent_athlete_links FOR EACH ROW EXECUTE FUNCTION guard_guardian_adult()
trigger public.parent_athlete_links «guard_minor_guardian_change» · activo · BEFORE UPDATE ON public.parent_athlete_links FOR EACH ROW EXECUTE FUNCTION guard_minor_guardian_change()
trigger public.parent_athlete_links «normalize_family_invitation» · activo · BEFORE INSERT ON public.parent_athlete_links FOR EACH ROW EXECUTE FUNCTION normalize_family_invitation()
trigger public.parent_athlete_links «stamp_family_link_verification» · activo · BEFORE UPDATE ON public.parent_athlete_links FOR EACH ROW EXECUTE FUNCTION stamp_family_link_verification()
trigger public.payment_requirements «guard_payment_status» · activo · BEFORE UPDATE ON public.payment_requirements FOR EACH ROW EXECUTE FUNCTION guard_payment_status()
trigger public.pipeline_events «guard_pipeline_event» · activo · BEFORE INSERT ON public.pipeline_events FOR EACH ROW EXECUTE FUNCTION guard_pipeline_event()
trigger public.private_profile_data «guard_date_of_birth» · activo · BEFORE INSERT OR UPDATE ON public.private_profile_data FOR EACH ROW EXECUTE FUNCTION guard_date_of_birth()
trigger public.private_profile_data «t_private_updated» · activo · BEFORE UPDATE ON public.private_profile_data FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.professional_credentials «guard_professional_credential» · activo · BEFORE INSERT OR UPDATE ON public.professional_credentials FOR EACH ROW EXECUTE FUNCTION guard_professional_credential()
trigger public.profiles «t_profiles_updated» · activo · BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.program_memberships «refresh_program_cache» · activo · AFTER INSERT OR UPDATE ON public.program_memberships FOR EACH ROW EXECUTE FUNCTION refresh_program_cache()
trigger public.program_memberships «sync_program_access» · activo · BEFORE INSERT OR UPDATE ON public.program_memberships FOR EACH ROW EXECUTE FUNCTION sync_program_access()
trigger public.recruiting_case_tasks «guard_recruiting_task» · activo · BEFORE INSERT OR UPDATE ON public.recruiting_case_tasks FOR EACH ROW EXECUTE FUNCTION guard_recruiting_task()
trigger public.recruiting_cases «guard_recruiting_case» · activo · BEFORE INSERT OR UPDATE ON public.recruiting_cases FOR EACH ROW EXECUTE FUNCTION guard_recruiting_case()
trigger public.recruiting_cases «log_recruiting_case_stage» · activo · AFTER INSERT OR UPDATE ON public.recruiting_cases FOR EACH ROW EXECUTE FUNCTION log_recruiting_case_stage()
trigger public.recruiting_cases «notify_case_athlete» · activo · AFTER INSERT OR UPDATE ON public.recruiting_cases FOR EACH ROW EXECUTE FUNCTION notify_case_athlete()
trigger public.recruiting_link_views «recruiting_link_views_alert» · activo · AFTER INSERT ON public.recruiting_link_views FOR EACH ROW EXECUTE FUNCTION alert_profile_view()
trigger public.recruiting_links «guard_recruiting_link» · activo · BEFORE INSERT OR UPDATE ON public.recruiting_links FOR EACH ROW EXECUTE FUNCTION guard_recruiting_link()
trigger public.recruiting_needs «t_needs_updated» · activo · BEFORE UPDATE ON public.recruiting_needs FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.representation_agreements «guard_representation_agreement» · activo · BEFORE INSERT OR UPDATE ON public.representation_agreements FOR EACH ROW EXECUTE FUNCTION guard_representation_agreement()
trigger public.representation_coverage «guard_representation_coverage» · activo · BEFORE INSERT OR UPDATE ON public.representation_coverage FOR EACH ROW EXECUTE FUNCTION guard_representation_coverage()
trigger public.representation_fee_attestations «guard_fee_attestation» · activo · BEFORE UPDATE ON public.representation_fee_attestations FOR EACH ROW EXECUTE FUNCTION guard_fee_attestation()
trigger public.saved_athletes «aa_identity_immutable» · activo · BEFORE UPDATE ON public.saved_athletes FOR EACH ROW EXECUTE FUNCTION guard_identity_immutable('owner_id', 'athlete_id', 'created_at')
trigger public.saved_items «pipeline_log_process_ins» · activo · AFTER INSERT ON public.saved_items FOR EACH ROW EXECUTE FUNCTION pipeline_log_process()
trigger public.saved_items «pipeline_log_process_upd» · activo · BEFORE UPDATE ON public.saved_items FOR EACH ROW EXECUTE FUNCTION pipeline_log_process()
trigger public.saved_items «t_guard_saved_item» · activo · BEFORE INSERT OR UPDATE OF target_kind, target_id ON public.saved_items FOR EACH ROW EXECUTE FUNCTION guard_saved_item()
trigger public.saved_items «t_saved_items_updated» · activo · BEFORE UPDATE ON public.saved_items FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.saved_searches «guard_saved_search» · activo · BEFORE INSERT OR UPDATE ON public.saved_searches FOR EACH ROW EXECUTE FUNCTION guard_saved_search()
trigger public.service_requests «guard_service_request» · activo · BEFORE INSERT OR UPDATE ON public.service_requests FOR EACH ROW EXECUTE FUNCTION guard_service_request()
trigger public.service_requests «t_service_requests_updated» · activo · BEFORE UPDATE ON public.service_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at()
trigger public.shortlist_access «guard_shortlist_access» · activo · BEFORE INSERT OR UPDATE ON public.shortlist_access FOR EACH ROW EXECUTE FUNCTION guard_shortlist_access()
trigger public.support_cases «guard_support_case» · activo · BEFORE INSERT OR UPDATE ON public.support_cases FOR EACH ROW EXECUTE FUNCTION guard_support_case()
trigger public.support_cases «limit_support_cases» · activo · BEFORE INSERT ON public.support_cases FOR EACH ROW EXECUTE FUNCTION limit_support_cases()
trigger public.trial_details «guard_trial_details» · activo · BEFORE INSERT OR UPDATE ON public.trial_details FOR EACH ROW EXECUTE FUNCTION guard_opportunity_specialization()
trigger public.user_roles «guard_adult_roles» · activo · BEFORE INSERT OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION guard_adult_roles()
trigger public.verification_decisions «verification_decisions_immutable» · activo · BEFORE UPDATE ON public.verification_decisions FOR EACH ROW EXECUTE FUNCTION guard_evidence_record('{reviewer_id}', '', '')
trigger public.verification_requests «sync_credential_decision» · activo · AFTER UPDATE ON public.verification_requests FOR EACH ROW EXECUTE FUNCTION sync_credential_decision()
trigger public.waitlist_leads «waitlist_leads_touch» · activo · BEFORE UPDATE ON public.waitlist_leads FOR EACH ROW EXECUTE FUNCTION waitlist_touch()
$foto$, E'\r', ''), E'\n'), E'\n');
  real text[]; nuevas text[]; faltan text[];
begin
  select coalesce(array_agg(linea), '{}') into real from (
    select regexp_replace(format('politica %s.%s «%s» · %s · %s · %s · USING %s · CHECK %s', p.schemaname, p.tablename, p.policyname,
             p.cmd, p.permissive, array_to_string(p.roles, ','), coalesce(p.qual, '-'), coalesce(p.with_check, '-')), '\s+', ' ', 'g') as linea
      from pg_policies p join pg_namespace n on n.nspname = p.schemaname where n.nspname !~ '^pg_' and n.nspname not in ('information_schema', 's2_test')
    union all
    select regexp_replace(format('funcion %s.%s(%s) · SECURITY DEFINER · dueño %s · ejecuta: %s', n.nspname, f.proname, pg_get_function_identity_arguments(f.oid), pg_get_userbyid(f.proowner),
             coalesce((select string_agg(r, ', ' order by r) from unnest(array['anon', 'authenticated']) r where has_function_privilege(r, f.oid, 'execute')), 'nadie')), '\s+', ' ', 'g')
      from pg_proc f join pg_namespace n on n.oid = f.pronamespace where f.prosecdef and n.nspname !~ '^pg_' and n.nspname not in ('information_schema', 's2_test')
    union all
    select format('tabla %s.%s · dueño %s · %s · %s: %s', n.nspname, c.relname, pg_get_userbyid(c.relowner), case when c.relkind = 'v' and coalesce(c.reloptions::text, '') ~ 'security_invoker=(true|on|1)' then 'vista security_invoker' when c.relkind in ('v', 'm') then 'VISTA SIN security_invoker' when c.relrowsecurity then 'con RLS' else 'SIN RLS' end, r.rol, coalesce(x.permisos, 'nada'))
      from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join (values ('anon'), ('authenticated')) r(rol)
      cross join lateral (
        select string_agg(case when has_table_privilege(r.rol, c.oid, v.permiso) then v.permiso else v.permiso || '(' || k.columnas || ')' end, ', ' order by v.orden) as permisos
          from (values (1, 'SELECT'), (2, 'INSERT'), (3, 'UPDATE'), (4, 'DELETE'), (5, 'TRUNCATE')) v(orden, permiso)
          left join lateral (select string_agg(a.attname, ', ' order by a.attname) as columnas from pg_attribute a
                              where v.orden <= 3 and a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
                                and has_column_privilege(r.rol, c.oid, a.attnum, case when v.orden <= 3 then v.permiso else 'SELECT' end)) k on true
         where has_table_privilege(r.rol, c.oid, v.permiso) or k.columnas is not null) x
     where c.relkind in ('r', 'p', 'v', 'm', 'f') and n.nspname !~ '^pg_' and n.nspname not in ('information_schema', 's2_test')
    union all
    select format('trigger %s.%s «%s» · %s · %s', n.nspname, c.relname, t.tgname, case t.tgenabled when 'D' then 'DESACTIVADO' when 'O' then 'activo' else 'modo ' || t.tgenabled::text end,
             regexp_replace(substr(pg_get_triggerdef(t.oid), strpos(pg_get_triggerdef(t.oid), t.tgname) + length(t.tgname) + 1), '\s+', ' ', 'g'))
      from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where not t.tgisinternal and n.nspname !~ '^pg_' and n.nspname not in ('information_schema', 's2_test')
    union all
    select format('rol %s · %s · miembro de: %s', r.rolname, case when r.rolbypassrls or r.rolsuper then 'SE SALTA LA RLS' else 'respeta la RLS' end,
             coalesce((select string_agg(distinct g.rolname, ', ') from pg_auth_members m join pg_roles g on g.oid = m.roleid where m.member = r.oid), 'ninguno'))
      from pg_roles r where r.rolname in ('anon', 'authenticated')
  ) x;
  nuevas := array(select unnest(real) except select unnest(esperado) order by 1);
  faltan := array(select unnest(esperado) except select unnest(real) order by 1);
  if cardinality(nuevas) > 0 or cardinality(faltan) > 0 then
    raise exception E'FALLO S2-17: han cambiado los permisos.\nAHORA (%):\n%\nANTES (%):\n%',
      cardinality(nuevas), array_to_string(nuevas[1:10], E'\n'), cardinality(faltan), array_to_string(faltan[1:10], E'\n');
  end if;
  raise notice 'OK S2-17: % permisos, sin cambios (modo estricto: %)', cardinality(real), coalesce(nullif(current_setting('s2.strict', true), ''), 'off');
end $s2$;

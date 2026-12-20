-- Run ONCE per Supabase project after the five test numbers (config.toml [auth.sms.test_otp]) have signed in once.
-- Users must be created by Supabase Auth itself (a row inserted straight into auth.users has no instance_id and Auth cannot see it).
-- TEST/STAGING ONLY: remove these users and the test_otp numbers before real customers use the app.
update public.profiles set role = 'customer', name = 'Test Customer' where phone = '+919999900001';
update public.profiles set role = 'rider',    name = 'Test Rider'    where phone = '+919999900002';
update public.profiles set role = 'picker',   name = 'Test Picker'   where phone = '+919999900003';
update public.profiles set role = 'billing',  name = 'Test Billing'  where phone = '+919999900004';
update public.profiles set role = 'owner',    name = 'Test Owner'    where phone = '+919999900005'

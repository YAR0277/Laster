alter table public.trips
  drop constraint trips_customer_id_fkey;

alter table public.trips
  add constraint trips_customer_id_fkey
  foreign key (customer_id)
  references public.customers(customer_id)
  on delete set null;
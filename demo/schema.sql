-- Wagwala database. Run once in a NEW Supabase project: SQL Editor > New query > paste > Run.
-- Everything is in one transaction, so if any line fails nothing is changed.
begin;

create extension if not exists btree_gist with schema extensions;
set local search_path = public, extensions;

-- ---------- Tables ----------
create table admins (
  id uuid primary key references auth.users on delete cascade
);

create table services (
  id text primary key,
  name text not null,
  price int not null check (price >= 0),        -- rupees
  unit text not null,
  duration interval not null,
  dogs_only boolean not null default false,
  active boolean not null default true,
  sort int not null default 0
);

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('client','caretaker')),
  full_name text not null default '' check (length(full_name) <= 80),
  photo_path text check (photo_path like id::text || '/%'),
  area text not null default '' check (length(area) <= 80),
  created_at timestamptz not null default now()
);

-- Phone and address live apart because row rules hide whole rows, not columns.
create table private_details (
  id uuid primary key references profiles on delete cascade,
  phone text check (phone ~ '^[6-9][0-9]{9}$'),
  address text not null default '' check (length(address) <= 300)
);

create table caretakers (
  id uuid primary key references profiles on delete cascade,
  bio text not null default '' check (length(bio) <= 600),
  experience_years int not null default 0 check (experience_years between 0 and 60),
  services text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended'))
);

create table id_documents (
  user_id uuid primary key references profiles on delete cascade,
  doc_type text not null check (doc_type in ('Driving licence','Voter ID','PAN card','Passport','Masked Aadhaar')),
  file_path text check (file_path like user_id::text || '/%'),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  uploaded_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  name text not null check (length(name) between 1 and 40),
  kind text not null default 'Dog' check (kind in ('Dog','Cat')),
  breed text not null default '' check (length(breed) <= 60),
  age_years numeric(3,1) check (age_years between 0 and 40),
  size text not null default 'Medium' check (size in ('Small','Medium','Large')),
  behaviour text not null default '' check (length(behaviour) <= 500),
  care_notes text not null default '' check (length(care_notes) <= 1000),
  photo_path text check (photo_path like owner_id::text || '/%'),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index on pets (owner_id);

create table vaccinations (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references pets on delete cascade,
  vaccine text not null check (length(vaccine) between 1 and 60),
  given_on date not null,
  due_on date check (due_on >= given_on),
  certificate_path text,
  created_at timestamptz not null default now()
);
create index on vaccinations (pet_id);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references profiles on delete set null,
  caretaker_id uuid references profiles on delete set null,
  pet_id uuid references pets on delete set null,
  service_id text not null references services,
  start_at timestamptz not null,
  end_at timestamptz not null check (end_at > start_at),
  qty int not null check (qty between 1 and 30),
  amount int not null,
  notes text not null default '' check (length(notes) <= 500),
  status text not null default 'requested'
    check (status in ('requested','confirmed','in_progress','completed','declined','cancelled')),
  created_at timestamptz not null default now(),
  -- The database itself refuses two overlapping confirmed jobs for one caretaker.
  constraint no_double_booking exclude using gist
    (caretaker_id with =, tstzrange(start_at, end_at) with &&)
    where (status in ('confirmed','in_progress'))
);
create index on bookings (client_id);
create index on bookings (caretaker_id);

create table reviews (
  booking_id uuid primary key references bookings on delete cascade,
  caretaker_id uuid references profiles on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text not null default '' check (length(comment) <= 500),
  created_at timestamptz not null default now()
);

create table admin_log (
  id bigint generated always as identity primary key,
  admin_id uuid,
  action text not null,
  target text not null,
  at timestamptz not null default now()
);

insert into services (id,name,price,unit,duration,dogs_only,sort) values
 ('haircut','Haircut',20,'haircut','1 hour',false,1),
 ('grooming','Home grooming',999,'visit','2 hours',false,2),
 ('walking','Dog walking',199,'walk','45 minutes',true,3),
 ('sitting','Home sitting',349,'visit','2 hours',false,4),
 ('boarding','Overnight boarding',899,'night','1 day',false,5),
 ('training','Basic training',699,'session','1 hour',false,6),
 ('vet','Vet trip',499,'trip','3 hours',false,7);

-- ---------- Helper checks ----------
-- True for admin accounts, even before the second login step. Unlocks no data.
create function am_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where id = auth.uid())
$$;

-- True only for an admin who has also passed the authenticator-app step.
create function is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admins where id = auth.uid())
$$;

-- THE privacy rule: details are shared only while a booking is live.
create function is_live(b bookings) returns boolean language sql stable security definer set search_path = '' as $$
  select b.status in ('confirmed','in_progress')
     and now() < b.end_at + interval '2 days'
     and exists (select 1 from public.caretakers c where c.id = b.caretaker_id and c.status = 'approved')
$$;

create function can_see_file(p_bucket text, p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select case p_bucket
    when 'photos' then
      exists (select 1 from public.profiles p join public.caretakers c on c.id = p.id
               where p.photo_path = p_name and c.status = 'approved')
      or exists (select 1 from public.bookings b
                   join public.profiles p on p.id = b.client_id
                   left join public.pets t on t.id = b.pet_id
                  where b.caretaker_id = auth.uid() and public.is_live(b)
                    and p_name in (p.photo_path, t.photo_path))
    when 'vaccines' then
      exists (select 1 from public.bookings b join public.vaccinations v on v.pet_id = b.pet_id
               where b.caretaker_id = auth.uid() and public.is_live(b) and v.certificate_path = p_name)
    else false end
$$;

create function id_recently_logged(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_log
    where admin_id = auth.uid() and target = p_name and at > now() - interval '2 minutes')
$$;

create function id_is_verified() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.id_documents where user_id = auth.uid() and status = 'verified')
$$;

-- ---------- Triggers ----------
create function handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare r text := case when new.raw_user_meta_data ->> 'role' = 'caretaker' then 'caretaker' else 'client' end;
begin
  insert into public.profiles (id, role, full_name)
    values (new.id, r, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80));
  insert into public.private_details (id) values (new.id);
  if r = 'caretaker' then insert into public.caretakers (id) values (new.id); end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- An approved caretaker cannot quietly become somebody else.
create function lock_approved_identity() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() = new.id
     and (new.full_name, new.photo_path) is distinct from (old.full_name, old.photo_path)
     and exists (select 1 from public.caretakers where id = new.id and status in ('approved','suspended')) then
    raise exception 'Your name and photo are locked after approval. Ask Wagwala to change them.';
  end if;
  return new;
end $$;
create trigger lock_identity before update on profiles
  for each row execute function lock_approved_identity();

-- ---------- Actions (the only way to change bookings, approvals and IDs) ----------
create function list_caretakers(p_service text) returns table
  (id uuid, full_name text, photo_path text, area text, bio text, experience_years int, services text[], rating numeric, reviews bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.photo_path, p.area, c.bio, c.experience_years, c.services,
         round(avg(r.rating), 1), count(r.rating)
    from public.caretakers c
    join public.profiles p on p.id = c.id
    left join public.reviews r on r.caretaker_id = c.id
   where auth.uid() is not null and c.status = 'approved' and p_service = any (c.services)
   group by p.id, c.id
   order by round(avg(r.rating), 1) desc nulls last, p.full_name
$$;

create function create_booking(p_caretaker uuid, p_pet uuid, p_service text, p_start timestamptz, p_qty int, p_notes text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare s public.services; t public.pets; new_id uuid; v_end timestamptz;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'client') then
    raise exception 'Only client accounts can book.'; end if;
  if not exists (select 1 from public.private_details where id = auth.uid() and phone is not null and address <> '') then
    raise exception 'Add your phone number and address in My details first.'; end if;
  select * into t from public.pets where id = p_pet and owner_id = auth.uid() and not archived;
  if not found then raise exception 'Choose one of your pets.'; end if;
  select * into s from public.services where id = p_service and active;
  if not found then raise exception 'That service is not available.'; end if;
  if s.dogs_only and t.kind <> 'Dog' then raise exception 'This service is for dogs only.'; end if;
  if not exists (select 1 from public.caretakers where id = p_caretaker and status = 'approved' and p_service = any (services)) then
    raise exception 'That caretaker is not available for this service.'; end if;
  if p_qty is null or p_qty not between 1 and 30 then raise exception 'Choose a quantity from 1 to 30.'; end if;
  if p_start is null or p_start < now() or p_start > now() + interval '90 days' then
    raise exception 'Choose a time within the next 90 days.'; end if;
  if (select count(*) from public.bookings where client_id = auth.uid() and status = 'requested' and start_at > now()) >= 10 then
    raise exception 'You already have 10 open requests. Cancel one first.'; end if;
  v_end := p_start + s.duration * p_qty;
  if exists (select 1 from public.bookings b where b.caretaker_id = p_caretaker and b.status in ('confirmed','in_progress')
              and tstzrange(b.start_at, b.end_at) && tstzrange(p_start, v_end)) then
    raise exception 'This caretaker is already booked at that time.'; end if;
  insert into public.bookings (client_id, caretaker_id, pet_id, service_id, start_at, end_at, qty, amount, notes)
    values (auth.uid(), p_caretaker, p_pet, p_service, p_start, v_end, p_qty, s.price * p_qty, coalesce(p_notes, ''))
    returning id into new_id;
  return new_id;
end $$;

create function set_booking_status(p_booking uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; ok boolean := false;
begin
  select * into b from public.bookings where id = p_booking for update;
  if public.is_admin() and found then
    ok := p_status = 'cancelled' and b.status in ('requested','confirmed','in_progress');
    if ok then insert into public.admin_log (admin_id, action, target) values (auth.uid(), 'Cancelled booking', p_booking::text); end if;
  elsif b.client_id = auth.uid() then
    ok := p_status = 'cancelled' and b.status in ('requested','confirmed');
  elsif b.caretaker_id = auth.uid() then
    if not exists (select 1 from public.caretakers where id = auth.uid() and status = 'approved') then
      raise exception 'Your caretaker account is not approved.'; end if;
    if p_status = 'confirmed' and b.start_at < now() then raise exception 'This request has expired.'; end if;
    ok := (b.status, p_status) in (('requested','confirmed'), ('requested','declined'),
          ('confirmed','in_progress'), ('confirmed','cancelled'), ('in_progress','completed'));
  end if;
  if not coalesce(ok, false) then raise exception 'You cannot make that change to this booking.'; end if;
  update public.bookings set status = p_status where id = p_booking;
exception when exclusion_violation then
  raise exception 'You already have a confirmed booking at that time.';
end $$;

create function add_review(p_booking uuid, p_rating int, p_comment text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.reviews (booking_id, caretaker_id, rating, comment)
    select id, caretaker_id, p_rating, coalesce(p_comment, '') from public.bookings
     where id = p_booking and client_id = auth.uid() and status = 'completed';
  if not found then raise exception 'You can review a booking after it is completed.'; end if;
exception when unique_violation then raise exception 'You already reviewed this booking.';
end $$;

-- One list for both sites. What it contains depends on the booking stage.
create function my_bookings() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.start_at desc), '[]') from (
    select b.start_at, jsonb_build_object(
      'id', b.id, 'service', s.name, 'unit', s.unit, 'qty', b.qty, 'amount', b.amount,
      'start_at', b.start_at, 'end_at', b.end_at, 'status', b.status, 'live', l.live,
      'reviewed', exists (select 1 from public.reviews r where r.booking_id = b.id),
      'notes', case when b.client_id = auth.uid() or l.live then b.notes end,
      'caretaker', case when b.client_id = auth.uid() then jsonb_build_object(
          'name', cp.full_name, 'photo', cp.photo_path, 'area', cp.area, 'bio', c.bio,
          'experience', c.experience_years,
          'phone', case when l.live then cd.phone end) end,
      'client', case when b.caretaker_id = auth.uid() then jsonb_build_object(
          'area', up.area,
          'name', case when l.live or b.status = 'completed' then up.full_name end,
          'photo', case when l.live then up.photo_path end,
          'phone', case when l.live then ud.phone end,
          'address', case when l.live then ud.address end) end,
      'pet', case
        when b.client_id = auth.uid() then jsonb_build_object('name', t.name, 'kind', t.kind)
        when l.live then to_jsonb(t) - 'owner_id' - 'archived' || jsonb_build_object('vaccinations',
          (select coalesce(jsonb_agg(jsonb_build_object('vaccine', v.vaccine, 'given_on', v.given_on,
              'due_on', v.due_on, 'certificate_path', v.certificate_path) order by v.given_on desc), '[]')
             from public.vaccinations v where v.pet_id = t.id))
        when b.status = 'requested' then jsonb_build_object('kind', t.kind, 'breed', t.breed, 'size', t.size)
        else jsonb_build_object('name', case when b.status = 'completed' then t.name end, 'kind', t.kind) end
    ) as j
    from public.bookings b
    cross join lateral (select public.is_live(b) as live) l
    join public.services s on s.id = b.service_id
    left join public.pets t on t.id = b.pet_id
    left join public.profiles cp on cp.id = b.caretaker_id
    left join public.caretakers c on c.id = b.caretaker_id
    left join public.private_details cd on cd.id = b.caretaker_id
    left join public.profiles up on up.id = b.client_id
    left join public.private_details ud on ud.id = b.client_id
    where auth.uid() in (b.client_id, b.caretaker_id)
    order by b.start_at desc limit 200) x
$$;

create function submit_id(p_type text, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.id_is_verified() then raise exception 'Your ID is already verified.'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'ids' and name = p_path
                  and (storage.foldername(name))[1] = auth.uid()::text) then
    raise exception 'Upload the ID file first.'; end if;
  insert into public.id_documents (user_id, doc_type, file_path) values (auth.uid(), p_type, p_path)
  on conflict (user_id) do update set doc_type = excluded.doc_type, file_path = excluded.file_path,
    status = 'pending', uploaded_at = now(), reviewed_at = null;
end $$;

-- Admin: opening an ID file is impossible until this has written a log line.
create function admin_open_id(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare f text;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select file_path into f from public.id_documents where user_id = p_user;
  if f is null then raise exception 'There is no ID file.'; end if;
  insert into public.admin_log (admin_id, action, target) values (auth.uid(), 'Opened ID file', f);
  return f;
end $$;

create function admin_review_id(p_user uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_status not in ('verified','rejected') then raise exception 'Unknown status.'; end if;
  update public.id_documents set status = p_status, reviewed_at = now() where user_id = p_user and file_path is not null;
  if not found then raise exception 'There is no ID file.'; end if;
  insert into public.admin_log (admin_id, action, target) values (auth.uid(), 'Marked ID ' || p_status, p_user::text);
end $$;

-- Call after deleting the file itself. Keeps the verified result, forgets the document.
create function admin_forget_id_file(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if exists (select 1 from public.id_documents d join storage.objects o on o.bucket_id = 'ids' and o.name = d.file_path
              where d.user_id = p_user) then raise exception 'The ID file has not been deleted yet.'; end if;
  update public.id_documents set file_path = null where user_id = p_user;
  insert into public.admin_log (admin_id, action, target) values (auth.uid(), 'Deleted ID file', p_user::text);
end $$;

create function admin_set_caretaker(p_user uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_status = 'approved' and not exists (select 1 from public.id_documents where user_id = p_user and status = 'verified') then
    raise exception 'Verify this caretaker''s ID before approving.'; end if;
  if p_status = 'approved' and exists (select 1 from public.profiles where id = p_user and (photo_path is null or full_name = '')) then
    raise exception 'This caretaker still needs a name and photo.'; end if;
  update public.caretakers set status = p_status where id = p_user;
  if not found then raise exception 'Caretaker not found.'; end if;
  insert into public.admin_log (admin_id, action, target) values (auth.uid(), 'Set caretaker to ' || p_status, p_user::text);
end $$;

-- ---------- Row Level Security: nothing is readable unless a rule below allows it ----------
alter table admins enable row level security;
alter table services enable row level security;
alter table profiles enable row level security;
alter table private_details enable row level security;
alter table caretakers enable row level security;
alter table id_documents enable row level security;
alter table pets enable row level security;
alter table vaccinations enable row level security;
alter table bookings enable row level security;
alter table reviews enable row level security;
alter table admin_log enable row level security;

revoke all on admins, services, profiles, private_details, caretakers, id_documents, pets, vaccinations,
  bookings, reviews, admin_log from anon, authenticated;
grant select on services, profiles, private_details, caretakers, id_documents, pets, vaccinations,
  bookings, reviews, admin_log to authenticated;
grant update (full_name, photo_path, area) on profiles to authenticated;
grant update (phone, address) on private_details to authenticated;
grant update (bio, experience_years, services) on caretakers to authenticated;
grant insert (owner_id, name, kind, breed, age_years, size, behaviour, care_notes, photo_path),
      update (name, kind, breed, age_years, size, behaviour, care_notes, photo_path, archived) on pets to authenticated;
grant insert (pet_id, vaccine, given_on, due_on, certificate_path), delete on vaccinations to authenticated;

create policy "read services" on services for select to authenticated using (true);
create policy "read own or admin" on profiles for select to authenticated using (id = (select auth.uid()) or (select is_admin()));
create policy "update own" on profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "read own or admin" on private_details for select to authenticated using (id = (select auth.uid()) or (select is_admin()));
create policy "update own" on private_details for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "read own or admin" on caretakers for select to authenticated using (id = (select auth.uid()) or (select is_admin()));
create policy "update own" on caretakers for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "read own or admin" on id_documents for select to authenticated using (user_id = (select auth.uid()) or (select is_admin()));
create policy "read own or admin" on pets for select to authenticated using (owner_id = (select auth.uid()) or (select is_admin()));
create policy "add own" on pets for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "update own" on pets for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
-- These look at pets, whose own rules already limit the rows to the owner (or an admin).
create policy "read own or admin" on vaccinations for select to authenticated
  using (exists (select 1 from pets p where p.id = pet_id));
create policy "add own" on vaccinations for insert to authenticated
  with check (exists (select 1 from pets p where p.id = pet_id and p.owner_id = (select auth.uid()))
              and (certificate_path is null or certificate_path like (select auth.uid())::text || '/%'));
create policy "delete own" on vaccinations for delete to authenticated
  using (exists (select 1 from pets p where p.id = pet_id and p.owner_id = (select auth.uid())));
create policy "admin reads" on bookings for select to authenticated using ((select is_admin()));
create policy "admin reads" on reviews for select to authenticated using ((select is_admin()));
create policy "admin reads" on admin_log for select to authenticated using ((select is_admin()));

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function am_admin(), is_admin(), can_see_file(text,text), id_recently_logged(text), id_is_verified(),
  list_caretakers(text), create_booking(uuid,uuid,text,timestamptz,int,text), set_booking_status(uuid,text),
  add_review(uuid,int,text), my_bookings(), submit_id(text,text), admin_open_id(uuid), admin_review_id(uuid,text),
  admin_forget_id_file(uuid), admin_set_caretaker(uuid,text) to authenticated;

-- ---------- Files: three private buckets, 5 MB limit ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('photos','photos',false,5242880,array['image/jpeg']),
 ('vaccines','vaccines',false,5242880,array['image/jpeg','application/pdf']),
 ('ids','ids',false,5242880,array['image/jpeg','application/pdf']);

create policy "wagwala upload to own folder" on storage.objects for insert to authenticated with check (
  bucket_id in ('photos','vaccines','ids') and (storage.foldername(name))[1] = (select auth.uid())::text
  and (bucket_id <> 'ids' or not public.id_is_verified()));
create policy "wagwala read" on storage.objects for select to authenticated using (
  (bucket_id in ('photos','vaccines','ids') and (storage.foldername(name))[1] = (select auth.uid())::text)
  or (bucket_id in ('photos','vaccines') and ((select public.is_admin()) or public.can_see_file(bucket_id, name)))
  or (bucket_id = 'ids' and (select public.is_admin()) and public.id_recently_logged(name)));
create policy "wagwala delete" on storage.objects for delete to authenticated using (
  (bucket_id in ('photos','vaccines','ids') and (storage.foldername(name))[1] = (select auth.uid())::text
    and (bucket_id <> 'ids' or not public.id_is_verified()))
  or (bucket_id = 'ids' and (select public.is_admin()) and public.id_recently_logged(name)));

commit;

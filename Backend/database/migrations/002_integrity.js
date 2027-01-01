// Foreign keys, unique rules and indexes. Rows that would break a key are reported, never silently deleted (except derived cache rows).
const h=require('../helpers');
exports.up=async db=>{
  const fk=(t,n,c,ref,del,clean)=>h.addForeignKey(db,t,n,c,ref,'id',del,clean);
  await fk('trips','fk_trips_user','user_id','users','CASCADE');
  await fk('bookings','fk_bookings_traveler','traveler_id','users','CASCADE');
  await fk('bookings','fk_bookings_guide','guide_id','users','CASCADE');
  await fk('expenses','fk_expenses_user','user_id','users','CASCADE');
  await fk('guide_profiles','fk_profiles_user','user_id','users','CASCADE');
  await fk('messages','fk_messages_sender','sender_id','users','CASCADE');
  await fk('messages','fk_messages_receiver','receiver_id','users','CASCADE');
  await fk('companions','fk_companions_from','from_id','users','CASCADE');
  await fk('companions','fk_companions_to','to_id','users','CASCADE');
  await fk('reviews','fk_reviews_booking','booking_id','bookings','CASCADE');
  await fk('reviews','fk_reviews_guide','guide_id','users','CASCADE');
  await fk('reviews','fk_reviews_traveler','traveler_id','users','CASCADE');
  await fk('user_prefs','fk_prefs_user','user_id','users','CASCADE');
  await fk('guide_docs','fk_docs_user','user_id','users','CASCADE');
  await fk('trip_plans','fk_plans_trip','trip_id','trips','CASCADE',true);   // derived data: orphans are safe to drop
  await fk('trip_places','fk_tplaces_trip','trip_id','trips','CASCADE',true);
  await h.addIndex(db,'bookings','idx_bookings_guide_dates','guide_id, start_date');
  await h.addIndex(db,'bookings','idx_bookings_traveler','traveler_id');
  await h.addIndex(db,'trips','idx_trips_user','user_id');
  await h.addIndex(db,'messages','idx_messages_pair','sender_id, receiver_id');
  await h.addIndex(db,'expenses','idx_expenses_user','user_id');
  await h.addIndex(db,'users','idx_users_role_status','role, status');
};

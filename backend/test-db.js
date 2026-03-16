const mysql = require('mysql2/promise');
async function run() {
  const conn = await mysql.createConnection({ host:'localhost', port:3306, user:'root', password:'Huawei@123', database:'hms_db' });

  console.log('--- PATIENTS ---');
  try {
    const [r] = await conn.execute(`SELECT p.id, p.mrn, CONCAT(u.first_name,' ',u.last_name) AS registered_by_name, l.name AS location_name FROM patients p JOIN users u ON u.id = p.registered_by JOIN locations l ON l.id = p.location_id LEFT JOIN insurance_info i ON i.patient_id = p.id LIMIT 1`);
    console.log('OK:', JSON.stringify(r[0]));
  } catch(e) { console.log('ERROR:', e.message); }

  console.log('--- ADMISSIONS ---');
  try {
    const [r] = await conn.execute(`SELECT a.*, CONCAT(p.first_name,' ',p.last_name) AS patient_name, CONCAT(adm.first_name,' ',adm.last_name) AS admitted_by_name FROM admissions a JOIN patients p ON p.id = a.patient_id JOIN users adm ON adm.id = a.admitted_by LIMIT 1`);
    console.log('OK:', JSON.stringify(r[0]).slice(0,150));
  } catch(e) { console.log('ERROR:', e.message); }

  console.log('--- MEDICATIONS ---');
  try {
    const [r] = await conn.execute(`SELECT * FROM medications WHERE is_active = 1 LIMIT 1`);
    console.log('OK:', JSON.stringify(r[0]));
  } catch(e) { console.log('ERROR:', e.message); }

  console.log('--- USERS ---');
  try {
    const [r] = await conn.execute(`SELECT u.id, u.location_id, u.first_name, l.name AS location_name FROM users u JOIN locations l ON l.id = u.location_id LIMIT 1`);
    console.log('OK:', JSON.stringify(r[0]));
  } catch(e) { console.log('ERROR:', e.message); }

  await conn.end();
}
run().catch(e => console.error('Fatal:', e.message));

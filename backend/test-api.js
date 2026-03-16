const http = require('http');

function req(method, path, body, token) {
  return new Promise((resolve) => {
    const opts = {
      hostname: 'localhost', port: 5000, path, method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }
    };
    const r = http.request(opts, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch(e) { resolve({ error: d }); } });
    });
    r.on('error', e => resolve({ error: e.message }));
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

async function run() {
  const login = await req('POST', '/api/v1/auth/login', { email: 'superadmin@hms.demo', password: 'Password@123' });
  if (!login.success) { console.log('Login failed:', JSON.stringify(login)); return; }
  const token = login.data.accessToken;
  console.log('Login OK — SuperAdmin\n');

  const tests = [
    ['GET', '/api/v1/patients'],
    ['GET', '/api/v1/admissions'],
    ['GET', '/api/v1/medications'],
    ['GET', '/api/v1/vitals/admission/1'],
    ['GET', '/api/v1/diagnoses/admission/1'],
    ['GET', '/api/v1/prescriptions/pending'],
    ['GET', '/api/v1/nursing/admission/1'],
    ['GET', '/api/v1/billing'],
    ['GET', '/api/v1/users'],
    ['GET', '/api/v1/dashboard'],
  ];

  for (const [method, path] of tests) {
    const res = await req(method, path, null, token);
    const ok = res.success;
    const count = Array.isArray(res.data) ? res.data.length + ' records' : (res.data ? 'OK' : '-');
    const err = ok ? '' : ('  => ' + (res.message || JSON.stringify(res).slice(0, 120)));
    const detail = (!ok && res.error) ? `\n    ERROR: ${res.error}` + (res.code ? `  [${res.code}]` : '') : '';
    console.log((ok ? '✓' : '✗'), path.padEnd(38), ok ? count : err, detail);
  }
}
run();

// A misplaced secret key must fail before a build can serialize any public env.
export function assertPublishableKey(key){
 if(/^sb_publishable_[A-Za-z0-9_-]{8,}$/.test(key))return;
 try{const parts=key.split('.'),claims=JSON.parse(Buffer.from(parts[1],'base64url').toString());if(parts.length===3&&claims.role==='anon')return;}catch{}
 throw Error('Use a Supabase publishable key (or legacy anon key). Secret/service-role keys are forbidden in VITE_SUPABASE_PUBLISHABLE_KEY.');
}

// Used only by the server's restricted login-budget/contact RPC client.
export function assertServerKey(key){
 if(typeof key==='string'&&/^sb_secret_[A-Za-z0-9_-]{8,}$/.test(key))return;
 try{const parts=key.split('.'),claims=JSON.parse(Buffer.from(parts[1],'base64url').toString());if(parts.length===3&&claims.role==='service_role')return;}catch{}
 throw Error('SUPABASE_RATE_LIMIT_KEY must be a server-only Supabase secret key (or legacy service-role key).');
}

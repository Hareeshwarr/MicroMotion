export default `<link rel="stylesheet" href="/sync.css">
<div id="syncLab">
<a href="/my-lab" class="back">My lab</a>
<div class="intro"><h1>Project sync</h1><a class="outline" href="/projects">Research projects ↗</a></div>
<div class="sync-grid">
<section aria-labelledby="sc-title">
 <div class="sc-head"><h2 id="sc-title">Projects on this device</h2><button id="sc-refresh" aria-label="Refresh projects" title="Refresh projects"><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7"><path d="M20 11a8 8 0 1 0-1.3 5 M20 4v7h-7"/></svg> Refresh</button></div>
 <div id="sc-rows"><p>Loading projects…</p></div>
 <p id="sc-status" role="status"></p>
 <div class="sc-line"><button id="sc-import" class="outline">Import JSON</button><input id="sc-file" hidden type="file" accept=".json,application/json" aria-label="Project bundle"><a class="btn" href="/projects?new=1">New project</a></div>
 <details><summary>What moves between devices?</summary><p>Sync or export a project to move its question, notes, references, annotations, attached robot designs, comparison baselines and public settings. Standalone designs stay in this browser. Raw trials, vault IDs, study records and recordings stay on this device.</p><p>On a second device, sign in to the same workspace and choose Download. Without an account, transfer the exported JSON and import it here as a new local copy.</p></details>
</section>
<aside aria-label="Workspace connection">
 <div class="sc-head"><h2>Cloud workspace</h2></div>
 <div id="sc-session" hidden><strong id="sc-user"></strong><p id="sc-server"></p><button id="sc-out" class="outline">Sign out</button><p>Local copies stay on this device after sign-out.</p></div>
 <div id="sc-guest" aria-busy="true">
 <form id="sc-auth" ${process.env.MM_SUPABASE_URL?'':'hidden'}>
  <p id="sc-domain">MicroMotion research account</p>
  <label>Email<input type="email" required id="sc-email" maxlength="254" autocomplete="username"></label>
  <label>Password<input type="password" required id="sc-password" minlength="8" maxlength="128" autocomplete="current-password"></label>
  <button class="btn" id="sc-auth-submit">Sign in</button>
  <button id="sc-mode" type="button">Create account</button>
 </form>
 <div id="sc-off" ${process.env.MM_SUPABASE_URL?'hidden':''}><p>Use JSON to transfer a project now, or connect a Supabase workspace to sign in on multiple devices.</p></div>
 <details id="sc-config">
  <summary>Connection settings</summary>
  <form id="sc-connect">
   <p>Use a dedicated <a href="https://supabase.com/dashboard/projects" target="_blank" rel="noopener noreferrer">Supabase project</a> you control. Run the <a href="/micromotion-sync.sql" download>setup SQL</a> once in its SQL editor and enable email authentication. Use the same project on each device.</p>
   <label>Project URL<input id="sc-url" type="url" required placeholder="https://…supabase.co" autocomplete="off"></label>
   <label>Publishable key<input id="sc-key" required placeholder="sb_publishable_…" autocomplete="off" spellcheck="false"></label>
   <button class="outline">Connect workspace</button>
   <button id="sc-reset" type="button" hidden>Disconnect</button>
  </form>
 </details>
 </div>
 <p id="sc-msg" role="status"></p>
</aside>
</div></div>
<script type="module" src="/sync.js"></script>`

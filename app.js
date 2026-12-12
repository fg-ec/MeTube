// MyTube v2 - Firebase library sync + optional YouTube account authorisation.
// Configure the Firebase web app, YouTube API key, and Google OAuth web client ID below.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA0WKWFz0ckSXuls1Qq84goictubQQwS-A",
  authDomain: "mytube-63e01.firebaseapp.com",
  projectId: "mytube-63e01",
  appId: "1:720270521146:web:4c80e06dff1dda4dccd603"
};
const YOUTUBE_API_KEY = "AIzaSyDXmweKVpx9ED9vXJ0hsbIbaoMy258s7Nw";
const GOOGLE_OAUTH_CLIENT_ID = "765460583454-bae3uj3h9t1r6s6ub7atu4g4psn8pd9h.apps.googleusercontent.com";
const firebaseReady = !Object.values(firebaseConfig).some(v => String(v).startsWith("YOUR_"));

let auth=null, db=null, user=null, videos={saved:[],history:[],subscriptions:[]};
let currentVideo=null, currentView="home", lastResults=[], youtubeAccessToken=null, tokenClient=null;
const $ = id => document.getElementById(id);
const grid=$("videoGrid"), status=$("status");

if(firebaseReady){
  const app=initializeApp(firebaseConfig); auth=getAuth(app); db=getFirestore(app);
  onAuthStateChanged(auth, async u=>{
    user=u; $("loginBtn").textContent=u ? (u.displayName?.split(" ")[0] || "Account") : "Sign in";
    if(u){await loadCloud(); renderCurrentView();}
    else {videos=loadLocal();renderCurrentView();}
  });
}else{
  $("loginBtn").title="Configure Firebase in app.js to enable sign-in and cloud sync";
  videos=loadLocal();
}

$("loginBtn").addEventListener("click",async()=>{
  if(!auth){toast("Configure Firebase in app.js first.");return;}
  try{if(user) await signOut(auth); else await signInWithPopup(auth,new GoogleAuthProvider());}
  catch(e){toast(e.message);}
});
$("youtubeBtn").addEventListener("click",connectYouTube);

function loadLocal(){try{return {...{saved:[],history:[],subscriptions:[]},...JSON.parse(localStorage.getItem("mytube-data")||"{}")};}catch{return {saved:[],history:[],subscriptions:[]};}}
function saveLocal(){localStorage.setItem("mytube-data",JSON.stringify(videos));}
async function loadCloud(){
  try{const snap=await getDoc(doc(db,"users",user.uid,"private","library"));
    videos=snap.exists()?{saved:[],history:[],subscriptions:[],...snap.data()}:{saved:[],history:[],subscriptions:[]};saveLocal();}
  catch(e){console.error(e);videos=loadLocal();toast("Cloud sync unavailable; using this device.");}
}
async function persist(){
  saveLocal();
  if(user&&db){try{await setDoc(doc(db,"users",user.uid,"private","library"),{...videos,updatedAt:serverTimestamp()});}
    catch(e){console.error(e);toast("Could not sync. Check your connection and Firebase rules.");}}
}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2800);}
function safeText(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function videoFromItem(item){const s=item.snippet||{};return {id:item.contentDetails?.videoId||item.id?.videoId||item.id,title:s.title||"Untitled",channel:s.channelTitle||"",channelId:s.channelId||"",thumb:s.thumbnails?.medium?.url||s.thumbnails?.high?.url||s.thumbnails?.default?.url||"",published:s.publishedAt||""};}
function uniqueVideos(items){const seen=new Set();return items.filter(v=>v?.id&&!seen.has(v.id)&&seen.add(v.id));}
function configuredYouTube(){return YOUTUBE_API_KEY&&!YOUTUBE_API_KEY.startsWith("YOUR_");}
async function requestYouTube(path,{oauth=false}={}){
  if(!configuredYouTube())throw new Error("Add your YouTube Data API key in app.js.");
  const url=new URL(`https://www.googleapis.com/youtube/v3/${path}`);url.searchParams.set("key",YOUTUBE_API_KEY);
  const headers={};if(oauth){if(!youtubeAccessToken)throw new Error("Connect your YouTube account first.");headers.Authorization=`Bearer ${youtubeAccessToken}`;}
  const r=await fetch(url,{headers});const data=await r.json();if(!r.ok)throw new Error(data.error?.message||`YouTube request failed (${r.status}).`);return data;
}
function loadGoogleIdentity(){return new Promise((resolve,reject)=>{
  if(window.google?.accounts?.oauth2){resolve();return;}
  const existing=document.querySelector('script[data-google-identity]');
  if(existing){existing.addEventListener("load",resolve,{once:true});existing.addEventListener("error",reject,{once:true});return;}
  const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;s.defer=true;s.dataset.googleIdentity="1";s.onload=resolve;s.onerror=()=>reject(new Error("Could not load Google sign-in service."));document.head.appendChild(s);
});}
async function connectYouTube(){
  if(!user){toast("First sign in with Google, then connect YouTube.");return;}
  if(!GOOGLE_OAUTH_CLIENT_ID||GOOGLE_OAUTH_CLIENT_ID.startsWith("YOUR_")){toast("Add your Google OAuth Web Client ID in app.js.");return;}
  try{
    await loadGoogleIdentity();
    tokenClient=window.google.accounts.oauth2.initTokenClient({
      client_id:GOOGLE_OAUTH_CLIENT_ID,
      scope:"https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/userinfo.email",
      callback:async response=>{
        if(response.error){toast(`YouTube authorisation failed: ${response.error}`);return;}
        youtubeAccessToken=response.access_token;
        try{
          const profile=await fetch("https://www.googleapis.com/oauth2/v2/userinfo",{headers:{Authorization:`Bearer ${youtubeAccessToken}`}}).then(r=>r.json());
          if(user.email&&profile.email&&user.email.toLowerCase()!==profile.email.toLowerCase()){
            youtubeAccessToken=null;window.google.accounts.oauth2.revoke(response.access_token);
            toast(`Please choose the same Google account (${user.email}) for YouTube.`);return;
          }
          $("youtubeBtn").textContent="YouTube connected";
          toast("YouTube connected. Importing your subscriptions…");
          await importSubscriptions();await buildPersonalisedHome();
        }catch(e){console.error(e);toast(e.message);}
      }
    });
    tokenClient.requestAccessToken({prompt:"consent"});
  }catch(e){toast(e.message||"Unable to start Google authorisation.");}
}
async function importSubscriptions(){
  if(!youtubeAccessToken)throw new Error("Connect YouTube first.");
  status.textContent="Importing your YouTube subscriptions…";
  let pageToken="", all=[];
  do{
    const q=new URLSearchParams({part:"snippet,contentDetails",mine:"true",maxResults:"50"});if(pageToken)q.set("pageToken",pageToken);
    const data=await requestYouTube(`subscriptions?${q}`,{oauth:true});
    all.push(...(data.items||[]).map(x=>({id:x.snippet?.resourceId?.channelId,title:x.snippet?.title||"Channel",thumbnail:x.snippet?.thumbnails?.default?.url||"",uploadsPlaylistId:x.contentDetails?.newItemCount!==undefined?x.contentDetails?.relatedPlaylists?.uploads:x.contentDetails?.relatedPlaylists?.uploads})).filter(x=>x.id));
    pageToken=data.nextPageToken||"";
  }while(pageToken);
  // The subscriptions endpoint does not include each channel's uploads playlist ID.
  // Resolve those IDs in one batched channels.list request (up to 50 channel IDs).
  for(let i=0;i<all.length;i+=50){
    const ids=all.slice(i,i+50).map(c=>c.id).join(",");
    if(!ids)continue;
    const details=await requestYouTube(`channels?part=contentDetails&id=${encodeURIComponent(ids)}`);
    const byId=new Map((details.items||[]).map(ch=>[ch.id,ch.contentDetails?.relatedPlaylists?.uploads]));
    for(const channel of all.slice(i,i+50))channel.uploadsPlaylistId=byId.get(channel.id)||"";
  }
  videos.subscriptions=all;await persist();
  toast(`Imported ${all.length} subscriptions.`);status.textContent=`${all.length} YouTube subscriptions imported and synced.`;
  if(currentView==="subscriptions")renderGrid(all.map(c=>({id:`channel:${c.id}`,title:c.title,channel:c.title,thumb:c.thumbnail,channelId:c.id,isChannel:true})),{channelCards:true});
}
async function subscriptionUploads(limit=18){
  const channels=(videos.subscriptions||[]).filter(c=>c.uploadsPlaylistId).slice(0,limit);
  const batches=await Promise.all(channels.map(async c=>{
    try{const q=new URLSearchParams({part:"snippet,contentDetails",playlistId:c.uploadsPlaylistId,maxResults:"6"});
      const d=await requestYouTube(`playlistItems?${q}`);return (d.items||[]).map(videoFromItem);}
    catch(e){console.warn("Could not load uploads for",c.title,e);return [];}
  }));
  return uniqueVideos(batches.flat()).sort((a,b)=>new Date(b.published)-new Date(a.published));
}
async function discover(){
  status.textContent="Finding videos for you…";grid.innerHTML="";
  try{
    if((videos.subscriptions||[]).length){await buildPersonalisedHome();return;}
    const data=await requestYouTube("videos?part=snippet&chart=mostPopular&regionCode=BH&maxResults=24");
    lastResults=(data.items||[]).map(videoFromItem);renderGrid(lastResults);status.textContent="Popular videos on YouTube. Connect your YouTube account for subscription-based picks.";
  }catch(e){status.textContent=e.message;renderGrid([]);}
}
async function buildPersonalisedHome(){
  if(!(videos.subscriptions||[]).length){await discover();return;}
  status.textContent="Building your picks from subscriptions and interests…";grid.innerHTML="";
  try{
    const uploads=await subscriptionUploads(18);
    const interestSources=[...(videos.saved||[]),...(videos.history||[])];
    const interestChannels=new Set(interestSources.map(v=>v.channelId).filter(Boolean));
    const preferred=uploads.filter(v=>interestChannels.has(v.channelId));
    const rest=uploads.filter(v=>!interestChannels.has(v.channelId));
    let combined=uniqueVideos([...preferred,...rest]);
    if(combined.length<12){
      const popular=await requestYouTube("videos?part=snippet&chart=mostPopular&regionCode=BH&maxResults=18");
      combined=uniqueVideos([...combined,...(popular.items||[]).map(videoFromItem)]);
    }
    lastResults=combined.slice(0,36);renderGrid(lastResults);
    status.textContent=`Picked from ${videos.subscriptions.length} subscriptions${interestSources.length?" and your saved/watch interests":""}. This is a subscription-based personal feed, not YouTube's private Home algorithm.`;
  }catch(e){status.textContent=e.message;renderGrid([]);}
}
async function search(q){
  if(!q.trim())return;status.textContent="Searching…";grid.innerHTML="";
  try{const data=await requestYouTube(`search?part=snippet&type=video&maxResults=24&q=${encodeURIComponent(q)}`);
    lastResults=(data.items||[]).map(videoFromItem);renderGrid(lastResults);status.textContent=`Search results for “${q}”`;}
  catch(e){status.textContent=e.message;renderGrid([]);}
}
function renderGrid(items,{channelCards=false}={}){
  lastResults=items;grid.innerHTML="";
  if(!items.length){grid.innerHTML='<div class="empty">Nothing to show here yet.</div>';return;}
  for(const v of items){
    const saved=(videos.saved||[]).some(x=>x.id===v.id);
    const card=document.createElement("article");card.className="video-card";
    card.innerHTML=`<div class="thumb-wrap"><img loading="lazy" src="${safeText(v.thumb)}" alt=""><span class="duration">${channelCards?"CHANNEL":"YouTube"}</span></div>
      <div class="video-info"><div class="channel-dot">${safeText((v.channel||v.title||"Y").slice(0,1).toUpperCase())}</div>
      <div class="video-copy"><h3>${safeText(v.title)}</h3><p>${safeText(v.channel||"")}</p><div class="card-actions">
      ${channelCards?'<button class="mini-btn open-channel">Open channel</button>':`<button class="mini-btn play">▶ Play</button><button class="mini-btn save">${saved?"✓ Saved":"＋ Save"}</button>`}</div></div></div>`;
    if(channelCards){card.querySelector(".open-channel").addEventListener("click",()=>{window.open(`https://www.youtube.com/channel/${encodeURIComponent(v.channelId)}`,"_blank","noopener");});}
    else{card.querySelector(".thumb-wrap").addEventListener("click",()=>play(v));card.querySelector(".play").addEventListener("click",()=>play(v));card.querySelector(".save").addEventListener("click",()=>toggleSave(v));}
    grid.append(card);
  }
}
async function toggleSave(v){
  videos.saved||=[];const i=videos.saved.findIndex(x=>x.id===v.id);
  if(i>=0){videos.saved.splice(i,1);toast("Removed from saved videos.");}
  else{videos.saved.unshift(v);toast("Saved to your library.");}
  await persist();if(currentView==="saved")renderGrid(videos.saved);else if(currentView==="home")renderGrid(lastResults);
}
function play(v){
  currentVideo=v;$("playerSection").classList.remove("hidden");
  $("player").src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1&rel=0`;
  $("playingTitle").textContent=v.title;$("playingChannel").textContent=v.channel;
  $("savePlayingBtn").textContent=(videos.saved||[]).some(x=>x.id===v.id)?"✓ Saved":"＋ Save";
  videos.history||=[];videos.history=videos.history.filter(x=>x.id!==v.id);videos.history.unshift({...v,playedAt:new Date().toISOString()});videos.history=videos.history.slice(0,100);persist();
  $("playerSection").scrollIntoView({behavior:"smooth",block:"start"});
}
$("savePlayingBtn").addEventListener("click",()=>{if(currentVideo)toggleSave(currentVideo);});
function renderCurrentView(){
  if(currentView==="saved")renderGrid(videos.saved||[]);
  else if(currentView==="history")renderGrid(videos.history||[]);
  else if(currentView==="subscriptions")renderGrid((videos.subscriptions||[]).map(c=>({id:`channel:${c.id}`,title:c.title,channel:c.title,thumb:c.thumbnail,channelId:c.id})),{channelCards:true});
}
function setView(view){
  currentView=view;document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  const names={home:["FOR YOU","Recommended videos"],subscriptions:["YOUR CHANNELS","Subscriptions"],saved:["YOUR LIBRARY","Saved videos"],history:["RECENTLY WATCHED","Watch history"]};
  $("sectionEyebrow").textContent=names[view][0];$("sectionTitle").textContent=names[view][1];
  $("welcome").classList.toggle("hidden",view!=="home");$("searchForm").parentElement.classList.toggle("hidden",view!=="home");
  $("refreshBtn").classList.toggle("hidden",view!=="home");
  if(view==="home")discover();else{status.textContent=user?"Your library is synced to your Google account.":"Stored on this device. Sign in to sync across devices.";renderCurrentView();}
}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
$("searchForm").addEventListener("submit",e=>{e.preventDefault();setView("home");search($("searchInput").value);});
$("refreshBtn").addEventListener("click",()=>((videos.subscriptions||[]).length?buildPersonalisedHome():discover()));
const savedTheme=localStorage.getItem("mytube-theme")||"dark";document.documentElement.dataset.theme=savedTheme;
$("themeBtn").addEventListener("click",()=>{const t=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=t;localStorage.setItem("mytube-theme",t);});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.error));
discover();

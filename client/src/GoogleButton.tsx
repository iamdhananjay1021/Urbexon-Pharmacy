import Loader from './Loader';
import {useEffect,useRef,useState} from 'react';
import {api} from './api';
import {runtime,type User} from './types';

type Sign=()=>Promise<string>;
let loading:Promise<Sign>|null=null;
// Firebase is downloaded only when someone opens the sign-in screen.
function load(config:NonNullable<typeof runtime.firebase>){
 return loading??=Promise.all([import('firebase/app'),import('firebase/auth')]).then(([{initializeApp},a])=>{
  // Urbexon keeps its own session, so nothing from Firebase is stored in the browser.
  const auth=a.initializeAuth(initializeApp(config),{persistence:a.inMemoryPersistence,popupRedirectResolver:a.browserPopupRedirectResolver});
  // Opens Google's hidden frame now. Left to the click, the person waits for it after choosing an account.
  void a.getRedirectResult(auth).catch(()=>{});
  const provider=new a.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
  return async()=>{const r=await a.signInWithPopup(auth,provider),token=await r.user.getIdToken();void a.signOut(auth);return token};
 }).catch(e=>{loading=null;throw e});
}
const problems:Record<string,string>={
 'auth/popup-blocked':'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
 'auth/unauthorized-domain':'Google sign-in is not allowed on this address yet.',
 'auth/operation-not-allowed':'Google sign-in is switched off for now.',
 'auth/network-request-failed':'Could not reach Google. Check your connection and try again.'
};
// Closing the window is a choice, not an error.
const quiet=['auth/popup-closed-by-user','auth/cancelled-popup-request','auth/user-cancelled'];

export default function GoogleButton({signup,onUser,onError}:{signup:boolean;onUser:(u:User)=>void;onError:(message:string)=>void}){
 const config=runtime.firebase,sign=useRef<Sign|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false);
 useEffect(()=>{
  if(!config)return;let current=true;
  // Loaded ahead of the click, so the browser still treats the pop-up as the user's own action.
  load(config).then(s=>{if(current){sign.current=s;setReady(true)}}).catch(()=>{/* the email form still works */});
  return()=>{current=false};
 },[config]);
 if(!config)return null;
 async function go(){
  if(!sign.current)return;setBusy(true);onError('');
  try{onUser(await api<User>('/auth/google','POST',{credential:await sign.current()}))}
  catch(e){const code=(e as {code?:string}).code??'';if(!quiet.includes(code))onError(problems[code]??(code?'Google sign-in did not finish. Try again.':e instanceof Error?e.message:'Something went wrong.'))}
  finally{setBusy(false)}
 }
 return <div className="ax-google">
  {busy&&<Loader overlay label={signup?'Creating your account…':'Signing you in…'}/>}
  <button type="button" className="ax-google-btn" disabled={!ready||busy} onClick={()=>void go()}>
   <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-2.700-.4-3.900H24v7.100h12.200c-.2 1.800-1.600 4.400-4.500 6.200l6.900 5.400c4.100-3.800 6.500-9.400 6.500-14.800z"/><path fill="#34A853" d="M24 46c6 0 11-2 14.600-5.400l-6.900-5.400c-1.9 1.300-4.400 2.200-7.700 2.200-5.900 0-10.800-3.900-12.600-9.200l-7.100 5.500C7.9 40.900 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.4 28.2c-.5-1.400-.7-2.700-.7-4.200s.3-2.900.7-4.200l-7.100-5.500C2.8 17.3 2 20.5 2 24s.8 6.700 2.3 9.700z"/><path fill="#EA4335" d="M24 10.6c4.2 0 7 1.800 8.600 3.300l6.300-6.1C35 4.200 30 2 24 2 15.4 2 7.900 7.1 4.3 14.3l7.1 5.500C13.2 14.500 18.1 10.6 24 10.6z"/></svg>
   <span>{busy?'Please wait…':signup?'Sign up with Google':'Continue with Google'}</span>
  </button>
  <p><span>or use email</span></p>
  {signup&&<small>By continuing with Google you agree to the <a href="/terms" target="_blank">Terms</a> and <a href="/privacy" target="_blank">Privacy policy</a>.</small>}
 </div>;
}

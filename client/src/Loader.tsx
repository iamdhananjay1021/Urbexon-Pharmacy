/** The brand mark with a turning ring. `full` fills the screen, `overlay` sits above the page, otherwise it centres in its box. */
export default function Loader({label='Loading…',full,overlay}:{label?:string;full?:boolean;overlay?:boolean}){
 return <div className={'ux-loader'+(full?' full':'')+(overlay?' overlay':'')} role="status" aria-live="polite">
  <span className="ux-loader-mark"><img src="/brand/logo-mark.png" alt="" width={44} height={44}/></span>
  <span className="ux-loader-text">{label}</span>
 </div>;
}

/** The Urbexon Pharmacy logo. Use `light` on dark backgrounds. Pharmacy websites show their own logo instead. */
export default function Logo({light=false,className=''}:{light?:boolean;className?:string}){
 return <img className={'ux-logo '+className} src={light?'/brand/logo-light.png':'/brand/logo.png'} width={720} height={200} alt="Urbexon Pharmacy"/>;
}

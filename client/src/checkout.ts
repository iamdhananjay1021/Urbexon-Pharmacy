// Razorpay Standard Checkout for subscriptions. Only the public key id is used here.
export type PaymentProof={razorpay_payment_id:string;razorpay_subscription_id:string;razorpay_signature:string};
type Instance={open:()=>void;on:(event:'payment.failed',handler:(r:{error?:{description?:string}})=>void)=>void};
type Razorpay=new(options:Record<string,unknown>)=>Instance;
const sdk=()=>(window as unknown as {Razorpay?:Razorpay}).Razorpay;
let loading:Promise<void>|null=null;
const load=()=>sdk()?Promise.resolve():loading??=new Promise<void>((done,failed)=>{
 const s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';
 s.onload=()=>done();s.onerror=()=>{loading=null;s.remove();failed(new Error('Could not open the payment window. Use the Razorpay payment page instead.'))};
 document.head.appendChild(s);
});
export async function openCheckout(o:{keyId:string;subscriptionId:string;description:string;onPaid:(proof:PaymentProof)=>void;onFailed:(reason:string)=>void;onClosed:()=>void}){
 await load();
 const Checkout=sdk()!;
 let settled=false;
 const window_=new Checkout({key:o.keyId,subscription_id:o.subscriptionId,name:'Urbexon Pharmacy',description:o.description,image:location.origin+'/brand/logo-mark.png',theme:{color:'#125c49'},
  handler:(r:PaymentProof)=>{settled=true;o.onPaid({razorpay_payment_id:r.razorpay_payment_id,razorpay_subscription_id:r.razorpay_subscription_id,razorpay_signature:r.razorpay_signature})},
  // A failed attempt keeps its own message when the window is then closed.
  modal:{ondismiss:()=>{if(!settled)o.onClosed()}}});
 window_.on('payment.failed',r=>{settled=true;o.onFailed(r.error?.description??'The bank declined the payment.')});
 window_.open();
}

/** Start a confirmed purchase once, using the existing server idempotency key. */
export async function startConfirmedReading<T extends {status:string;jobId:string|null}>(
 rows:readonly T[],matches:(item:T)=>boolean,current:()=>boolean,enqueue:(item:T)=>Promise<unknown>,
):Promise<T>{
 const matching=rows.filter(matches);
 if(matching.length!==1)throw Error('PURCHASE_NOT_CONFIRMED');
 const item=matching[0]!;
 if(item.status==='revoked'||item.status==='deleted')throw Error('PURCHASE_NOT_AVAILABLE');
 if(current()&&item.status==='purchased'&&item.jobId===null)await enqueue(item);
 return item;
}

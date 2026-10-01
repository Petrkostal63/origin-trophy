import type {DatabaseSync,SQLInputValue} from "node:sqlite";

/** Test-only virtual SQLite clock evaluated by SQL, not at bind time.
 * Native-clock delay coverage deliberately does not install this override.
 */
export function installDatabaseClock(sql:DatabaseSync,now:()=>number):void {
 sql.function("strftime",(format:SQLInputValue,value:SQLInputValue)=>{
  if(value!=="now")throw new Error("Unexpected virtual database clock input");
  const time=now();if(!Number.isSafeInteger(time)||time<0)return null;
  if(format==="%s")return String(Math.floor(time/1000));
  if(format==="%f")return String(Math.floor(time/1000)%60).padStart(2,"0")+"."+String(time%1000).padStart(3,"0");
  throw new Error("Unexpected virtual database clock format");
 });
}

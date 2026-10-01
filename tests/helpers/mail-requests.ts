import { after } from "node:test";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AesGcmSecretProtector } from "../../lib/auth/secret-protector.ts";
import { SqlMailRequestStore } from "../../lib/email/provider-requests.ts";
import type { Database, Statement } from "../../lib/preseason/repository.ts";

const owned:DatabaseSync[]=[];
after(()=>{for(const sql of owned)sql.close();});
const protector=await AesGcmSecretProtector.fromRawKey("mail-test",new Uint8Array(32).fill(17));
export function mailDatabase(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {
      bind(...args:unknown[]) {return prepare(query,args as SQLInputValue[]);},
      async first<T>() {return (sql.prepare(query).get(...values)??null) as T|null;},
      async all<T>() {return {results:sql.prepare(query).all(...values) as T[]};},
    };
  }
  return {prepare,async batch<T>(statements:Statement[]) {
    sql.exec("BEGIN");
    try {const results=[];for(const s of statements)results.push(await s.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}
/** Real migrated SQL + explicit test encryption; never imported by production. */
export function testRequestStore(db?:Database):SqlMailRequestStore {
  if(!db) {
    const sql=new DatabaseSync(":memory:");owned.push(sql);sql.exec("PRAGMA foreign_keys=ON");
    for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
      sql.exec(readFileSync("drizzle/"+file,"utf8"));
    db=mailDatabase(sql);
  }
  return new SqlMailRequestStore(db,protector,()=>1000);
}

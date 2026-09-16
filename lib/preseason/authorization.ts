export type Identity={accountId:string;workEmailVerifiedAt:number|null;disabledAt:number|null};
export type Role="owner"|"admin"|"viewer";
export function requireVerifiedIdentity(identity:Identity|null):Identity {
  if(!identity||identity.disabledAt!==null||identity.workEmailVerifiedAt===null)throw new Error("Verified work-email identity required");
  return identity;
}
export function authorizeCompany(identity:Identity|null,membership:{accountId:string;companyId:string;role:Role}|null,companyId:string,write=false) {
  const account=requireVerifiedIdentity(identity);
  if(!membership||membership.accountId!==account.accountId||membership.companyId!==companyId||
    (write&&membership.role==="viewer"))throw new Error("Company access denied");
  return account;
}
export type ApplicationState="draft"|"submitted"|"under_review"|"accepted"|"rejected"|"changes_requested";
const transitions:Record<ApplicationState,ApplicationState[]>={
  draft:["submitted"],submitted:["under_review"],under_review:["accepted","rejected","changes_requested"],
  changes_requested:["submitted"],accepted:[],rejected:[],
};
export function transitionApplication(from:ApplicationState,to:ApplicationState,actor:"company"|"reviewer",attested:boolean) {
  if(!transitions[from].includes(to)||(actor==="company"&&to!=="submitted")||(actor==="reviewer"&&to==="submitted")||
    (to==="submitted"&&!attested))throw new Error("Application transition denied");
  return to;
}
export function normalizeCompanyDomain(value:string):string {
  const input=value.trim().toLowerCase();
  if(!/^[a-z0-9.-]+$/.test(input)||!input.includes(".")||input.includes(".."))throw new Error("Invalid company domain");
  const labels=input.split(".");
  if(labels.some(l=>!l||l.startsWith("-")||l.endsWith("-")||l.length>63)||input.length>253)throw new Error("Invalid company domain");
  return input;
}

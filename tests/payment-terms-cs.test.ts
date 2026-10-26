import { test } from "node:test";
import assert from "node:assert/strict";
import { BUSINESS_PAYMENT_TERMS, BUSINESS_PAYMENT_TERMS_CS, paymentTermsFor } from "../lib/business/payment-terms.ts";

test("the Czech payment terms mirror the English ones point by point, and Czech visitors get them",()=>{
  assert.equal(BUSINESS_PAYMENT_TERMS_CS.summary.length,BUSINESS_PAYMENT_TERMS.summary.length);
  for(const [i,point] of BUSINESS_PAYMENT_TERMS_CS.summary.entries()) {
    // Amounts and the contact address are identical in both languages.
    for(const fact of BUSINESS_PAYMENT_TERMS.summary[i].match(/€\d+|\d+ hours|office@origintrophy\.com|09724184/g)??[])
      assert.ok(point.includes(fact.replace(/€(\d+)/,"$1 €").replace(" hours"," hodin")),`${i}: ${fact}`);
  }
  assert.equal(paymentTermsFor(true).summary,BUSINESS_PAYMENT_TERMS_CS.summary);
  assert.equal(paymentTermsFor(false).summary,BUSINESS_PAYMENT_TERMS.summary);
});

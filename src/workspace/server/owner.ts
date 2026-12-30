import { digest } from "./account";
import { rows, type DB } from "./db";
import type { Account, OwnerOffer, Command } from "../model";
import { str } from "../input";
import { requireRule } from "../rules";
import { logEvent } from "./subscription";

type OfferRow = OwnerOffer & { id: number };
export async function ownerInvitation(db: DB, user: Account, c: Command) {
  const hash = digest(str(c.token, 64, 64));
  const lookup = `SELECT o.id,o.name,o.plan,o.capacity,(o.contract->>'months')::int AS months,o.contract->>'start' AS start,h.expires_at
 FROM ws_orgs o JOIN ws_provisions h ON h.org_id=o.id
 WHERE h.digest=$1 AND h.owner_email=$2 AND h.accepted_at IS NULL AND h.expires_at>clock_timestamp()`;
  const args = [hash, user.email];
  const invalid = "لینک معتبر نیست، قبلاً استفاده شده یا برای ایمیل دیگری صادر شده است.";
  const [offer] = await rows<OfferRow>(db, lookup, args);
  requireRule(offer, invalid, 404);
  if (c.action === "ownerOffer") return { offer };
  requireRule(c.action === "acceptOwner");
  // Always lock the company first, like the operator. Recheck the link after waiting.
  await db.query("SELECT id FROM ws_orgs WHERE id=$1 FOR UPDATE", [offer.id]);
  const [confirmed] = await rows<OfferRow>(db, lookup + " FOR UPDATE OF h", args);
  requireRule(confirmed && confirmed.id === offer.id, invalid, 404);
  await db.query("INSERT INTO ws_members(org_id,account_id,role) VALUES($1,$2,'owner')", [
    offer.id,
    user.id,
  ]);
  await db.query(
    "UPDATE ws_provisions SET accepted_by=$2,accepted_at=statement_timestamp(),digest=NULL,expires_at=NULL WHERE org_id=$1",
    [offer.id, user.id]
  );
  await db.query(
    `UPDATE ws_orgs SET starts_at=coalesce(starts_at,statement_timestamp()),
 ends_at=coalesce(ends_at,statement_timestamp()+make_interval(months=>$2::int)),revision=revision+1 WHERE id=$1`,
    [offer.id, confirmed.months]
  );
  await logEvent(db, offer.id, "accept", "شناسهٔ مالک " + user.id);
  return { org: offer.id };
}

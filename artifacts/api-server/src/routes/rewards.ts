import { Router, type IRouter } from "express";
import { pool } from "../lib/db.js";

const router: IRouter = Router();

export const BADGE_DEFINITIONS = [
  { id: "first_log",  label: "First Gratitude", description: "Logged your very first entry",  icon: "star",    milestone: "1 log" },
  { id: "streak_3",   label: "3-Day Streak",    description: "Logged 3 days in a row",        icon: "zap",     milestone: "3-day streak" },
  { id: "streak_10",  label: "10-Day Streak",   description: "Logged 10 days in a row",       icon: "zap",     milestone: "10-day streak" },
  { id: "streak_30",  label: "30-Day Streak",   description: "Logged 30 days in a row",       icon: "award",   milestone: "30-day streak" },
  { id: "streak_100", label: "100-Day Streak",  description: "Logged 100 days in a row",      icon: "award",   milestone: "100-day streak" },
  { id: "logs_30",    label: "30 Logs",         description: "Reached 30 total log entries",  icon: "book",    milestone: "30 logs" },
  { id: "logs_100",   label: "100 Logs",        description: "Reached 100 total log entries", icon: "book",    milestone: "100 logs" },
];

export async function calculateStreak(userId: string): Promise<number> {
  const result = await pool.query(
    `SELECT DISTINCT date::text AS date FROM gratitude_entries WHERE user_id = $1 ORDER BY date DESC`,
    [userId]
  );
  const dates: string[] = result.rows.map((r) => r.date as string);
  if (!dates.length) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split("T")[0];
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];

  if (dates[0] !== todayStr && dates[0] !== yesterdayStr) return 0;

  let streak = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1]);
    const curr = new Date(dates[i]);
    const diff = Math.round((prev.getTime() - curr.getTime()) / 86400000);
    if (diff === 1) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export async function checkAndAwardBadges(
  userId: string,
  totalLogs: number,
  streak: number
): Promise<string[]> {
  const existing = await pool.query(
    "SELECT badge_id FROM user_badges WHERE user_id = $1",
    [userId]
  );
  const earned = new Set(existing.rows.map((r) => r.badge_id as string));

  const candidates: string[] = [];
  if (totalLogs >= 1)   candidates.push("first_log");
  if (streak >= 3)      candidates.push("streak_3");
  if (streak >= 10)     candidates.push("streak_10");
  if (streak >= 30)     candidates.push("streak_30");
  if (streak >= 100)    candidates.push("streak_100");
  if (totalLogs >= 30)  candidates.push("logs_30");
  if (totalLogs >= 100) candidates.push("logs_100");

  const newBadges = candidates.filter((b) => !earned.has(b));
  if (newBadges.length > 0) {
    const values = newBadges.map((b, i) => `($1, $${i + 2})`).join(", ");
    await pool.query(
      `INSERT INTO user_badges (user_id, badge_id) VALUES ${values} ON CONFLICT DO NOTHING`,
      [userId, ...newBadges]
    );
  }
  return newBadges;
}

function rowToRewardItem(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    name: row.name as string,
    description: (row.description as string) ?? null,
    coinCost: row.coin_cost as number,
    badgeId: (row.badge_id as string) ?? null,
    shopifyProductId: (row.shopify_product_id as string) ?? null,
    shopifyVariantId: (row.shopify_variant_id as string) ?? null,
    isActive: row.is_active as boolean,
    createdAt: (row.created_at as Date).toISOString(),
  };
}

function rowToTransaction(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    rewardItemId: row.reward_item_id as string,
    coinsSpent: row.coins_spent as number,
    status: row.status as string,
    shippingFirstName: row.shipping_first_name as string,
    shippingLastName: row.shipping_last_name as string,
    shippingAddress1: row.shipping_address1 as string,
    shippingAddress2: (row.shipping_address2 as string) ?? null,
    shippingCity: row.shipping_city as string,
    shippingState: row.shipping_state as string,
    shippingZip: row.shipping_zip as string,
    shopifyOrderId: (row.shopify_order_id as string) ?? null,
    requestedAt: (row.requested_at as Date).toISOString(),
    fulfilledAt: row.fulfilled_at ? (row.fulfilled_at as Date).toISOString() : null,
  };
}

async function stubShopifyOrder(params: {
  rewardItemId: string;
  shopifyProductId: string | null;
  shopifyVariantId: string | null;
  shipping: {
    firstName: string; lastName: string;
    address1: string; address2: string | null;
    city: string; state: string; zip: string;
  };
  transactionId: string;
}): Promise<string | null> {
  // TODO: Replace this stub with a real Shopify Storefront/Admin API call once
  // the Shopify store and Storefront API token are configured.
  // Expected flow:
  //   1. POST to https://{shop}.myshopify.com/api/2024-01/graphql.json
  //      with a draftOrderCreate or checkoutCreate mutation
  //   2. Associate product variant: params.shopifyVariantId
  //   3. Set shipping address from params.shipping
  //   4. Return the Shopify order ID
  console.log("[Shopify Stub] Would create order for transaction", params.transactionId, {
    productId: params.shopifyProductId,
    variantId: params.shopifyVariantId,
    shipping: params.shipping,
  });
  return null;
}

router.get("/rewards/:userId", async (req, res): Promise<void> => {
  const { userId } = req.params;
  if (!userId) { res.status(400).json({ error: "Missing userId" }); return; }

  const userRes = await pool.query("SELECT coins FROM users WHERE id = $1", [userId]);
  if (!userRes.rows.length) { res.status(404).json({ error: "User not found" }); return; }

  const badgesRes = await pool.query(
    "SELECT badge_id, earned_at FROM user_badges WHERE user_id = $1 ORDER BY earned_at ASC",
    [userId]
  );
  const streak = await calculateStreak(userId);
  const totalRes = await pool.query(
    "SELECT COUNT(*) AS count FROM gratitude_entries WHERE user_id = $1",
    [userId]
  );
  const totalLogs = parseInt(totalRes.rows[0].count as string, 10);

  res.json({
    coins: userRes.rows[0].coins as number,
    streak,
    totalLogs,
    badges: badgesRes.rows.map((r) => ({
      id: r.badge_id as string,
      earnedAt: (r.earned_at as Date).toISOString(),
    })),
    badgeDefinitions: BADGE_DEFINITIONS,
  });
});

router.get("/rewards/eligible/:userId", async (req, res): Promise<void> => {
  const { userId } = req.params;
  if (!userId) { res.status(400).json({ error: "Missing userId" }); return; }

  const userRes = await pool.query("SELECT coins FROM users WHERE id = $1", [userId]);
  if (!userRes.rows.length) { res.status(404).json({ error: "User not found" }); return; }

  const earnedBadges = await pool.query(
    "SELECT badge_id FROM user_badges WHERE user_id = $1",
    [userId]
  );
  const earnedSet = new Set(earnedBadges.rows.map((r) => r.badge_id as string));

  const items = await pool.query(
    "SELECT * FROM reward_items WHERE is_active = true ORDER BY coin_cost ASC"
  );

  const transactions = await pool.query(
    "SELECT * FROM coin_transactions WHERE user_id = $1",
    [userId]
  );
  const txMap = new Map<string, Record<string, unknown>>();
  for (const tx of transactions.rows) {
    txMap.set(tx.reward_item_id as string, tx);
  }

  const eligible = items.rows
    .map((item) => {
      const tx = txMap.get(item.id as string) ?? null;
      const badgeRequired = item.badge_id as string | null;
      return {
        item: rowToRewardItem(item),
        redemption: tx ? rowToTransaction(tx) : null,
        badgeEarned: !badgeRequired || earnedSet.has(badgeRequired),
      };
    });

  res.json({ coins: userRes.rows[0].coins as number, eligible });
});

router.post("/rewards/redeem", async (req, res): Promise<void> => {
  const { userId, rewardItemId, shipping } = req.body as {
    userId: string;
    rewardItemId: string;
    shipping: {
      firstName: string; lastName: string;
      address1: string; address2?: string;
      city: string; state: string; zip: string;
    };
  };

  if (!userId || !rewardItemId || !shipping?.firstName || !shipping?.lastName ||
      !shipping?.address1 || !shipping?.city || !shipping?.state || !shipping?.zip) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const itemRes = await pool.query(
    "SELECT * FROM reward_items WHERE id = $1 AND is_active = true",
    [rewardItemId]
  );
  if (!itemRes.rows.length) { res.status(404).json({ error: "Reward item not found" }); return; }
  const item = itemRes.rows[0];

  const existing = await pool.query(
    "SELECT id FROM coin_transactions WHERE user_id = $1 AND reward_item_id = $2",
    [userId, rewardItemId]
  );
  if (existing.rows.length) {
    res.status(409).json({ error: "Already redeemed" });
    return;
  }

  const userRes = await pool.query("SELECT coins FROM users WHERE id = $1 FOR UPDATE", [userId]);
  if (!userRes.rows.length) { res.status(404).json({ error: "User not found" }); return; }
  const coins = userRes.rows[0].coins as number;
  const coinCost = item.coin_cost as number;
  if (coins < coinCost) {
    res.status(400).json({ error: "Insufficient coins" });
    return;
  }

  await pool.query("UPDATE users SET coins = coins - $1 WHERE id = $2", [coinCost, userId]);

  const txId = Date.now().toString() + Math.random().toString(36).substring(2, 9);
  await pool.query(
    `INSERT INTO coin_transactions
      (id, user_id, reward_item_id, coins_spent, status,
       shipping_first_name, shipping_last_name, shipping_address1, shipping_address2,
       shipping_city, shipping_state, shipping_zip)
     VALUES ($1,$2,$3,$4,'pending',$5,$6,$7,$8,$9,$10,$11)`,
    [
      txId, userId, rewardItemId, coinCost,
      shipping.firstName, shipping.lastName,
      shipping.address1, shipping.address2 ?? null,
      shipping.city, shipping.state, shipping.zip,
    ]
  );

  const shopifyOrderId = await stubShopifyOrder({
    rewardItemId,
    shopifyProductId: item.shopify_product_id as string | null,
    shopifyVariantId: item.shopify_variant_id as string | null,
    shipping: {
      firstName: shipping.firstName, lastName: shipping.lastName,
      address1: shipping.address1, address2: shipping.address2 ?? null,
      city: shipping.city, state: shipping.state, zip: shipping.zip,
    },
    transactionId: txId,
  });

  if (shopifyOrderId) {
    await pool.query(
      "UPDATE coin_transactions SET shopify_order_id = $1 WHERE id = $2",
      [shopifyOrderId, txId]
    );
  }

  const txRes = await pool.query("SELECT * FROM coin_transactions WHERE id = $1", [txId]);
  const updatedCoins = await pool.query("SELECT coins FROM users WHERE id = $1", [userId]);

  res.json({
    transaction: rowToTransaction(txRes.rows[0]),
    totalCoins: updatedCoins.rows[0].coins as number,
  });
});

router.get("/admin/reward-items", async (req, res): Promise<void> => {
  const items = await pool.query("SELECT * FROM reward_items ORDER BY created_at DESC");
  res.json({ items: items.rows.map(rowToRewardItem) });
});

router.post("/admin/reward-items", async (req, res): Promise<void> => {
  const { name, description, coinCost, badgeId, shopifyProductId, shopifyVariantId, isActive } = req.body;
  if (!name || coinCost === undefined) {
    res.status(400).json({ error: "name and coinCost are required" });
    return;
  }
  const id = "item_" + Date.now().toString() + Math.random().toString(36).substring(2, 7);
  await pool.query(
    `INSERT INTO reward_items (id, name, description, coin_cost, badge_id, shopify_product_id, shopify_variant_id, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [id, name, description ?? null, coinCost, badgeId ?? null,
     shopifyProductId ?? null, shopifyVariantId ?? null, isActive ?? true]
  );
  const r = await pool.query("SELECT * FROM reward_items WHERE id = $1", [id]);
  res.json({ item: rowToRewardItem(r.rows[0]) });
});

router.patch("/admin/reward-items/:id", async (req, res): Promise<void> => {
  const { id } = req.params;
  const { name, description, coinCost, badgeId, shopifyProductId, shopifyVariantId, isActive } = req.body;
  const sets: string[] = [];
  const values: unknown[] = [];
  let idx = 1;
  if (name !== undefined)             { sets.push(`name = $${idx++}`);               values.push(name); }
  if (description !== undefined)      { sets.push(`description = $${idx++}`);        values.push(description); }
  if (coinCost !== undefined)         { sets.push(`coin_cost = $${idx++}`);          values.push(coinCost); }
  if (badgeId !== undefined)          { sets.push(`badge_id = $${idx++}`);           values.push(badgeId); }
  if (shopifyProductId !== undefined) { sets.push(`shopify_product_id = $${idx++}`); values.push(shopifyProductId); }
  if (shopifyVariantId !== undefined) { sets.push(`shopify_variant_id = $${idx++}`); values.push(shopifyVariantId); }
  if (isActive !== undefined)         { sets.push(`is_active = $${idx++}`);          values.push(isActive); }
  if (!sets.length) { res.status(400).json({ error: "Nothing to update" }); return; }
  values.push(id);
  await pool.query(`UPDATE reward_items SET ${sets.join(", ")} WHERE id = $${idx}`, values);
  const r = await pool.query("SELECT * FROM reward_items WHERE id = $1", [id]);
  if (!r.rows.length) { res.status(404).json({ error: "Item not found" }); return; }
  res.json({ item: rowToRewardItem(r.rows[0]) });
});

router.delete("/admin/reward-items/:id", async (req, res): Promise<void> => {
  const { id } = req.params;
  await pool.query("UPDATE reward_items SET is_active = false WHERE id = $1", [id]);
  res.json({ success: true });
});

router.get("/admin/transactions", async (req, res): Promise<void> => {
  const result = await pool.query(`
    SELECT ct.*, u.username, u.email, ri.name AS item_name, ri.coin_cost
    FROM coin_transactions ct
    JOIN users u ON u.id = ct.user_id
    JOIN reward_items ri ON ri.id = ct.reward_item_id
    ORDER BY ct.requested_at DESC
  `);
  res.json({
    transactions: result.rows.map((r) => ({
      ...rowToTransaction(r),
      username: r.username as string,
      email: r.email as string,
      itemName: r.item_name as string,
    })),
  });
});

router.patch("/admin/transactions/:id/fulfill", async (req, res): Promise<void> => {
  const { id } = req.params;
  await pool.query(
    "UPDATE coin_transactions SET status = 'fulfilled', fulfilled_at = NOW() WHERE id = $1",
    [id]
  );
  const r = await pool.query("SELECT * FROM coin_transactions WHERE id = $1", [id]);
  if (!r.rows.length) { res.status(404).json({ error: "Transaction not found" }); return; }
  res.json({ transaction: rowToTransaction(r.rows[0]) });
});

export default router;

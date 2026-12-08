import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedState } from '../data/seedData';
import {
  buildPriceComparisonMatrix,
  calculateEstimatedPrepMinutes,
  calculateOrderPoints,
  canAccessCanteen,
  canCancelOrder,
  canClaimFreeGift,
  computeCanteenFinance,
  generateQrMatrix,
  getRushHourStatus,
  getVisibleMenuForCanteenStaff,
  getVisibleOrdersForCanteenStaff,
  getVisibleOrdersForStudent,
  getWalkTimeLabel,
  sortCanteensByLocation,
  validateOrderSubmission,
} from './quickbiteLogic';

test('walk-time rules map distance ranges accurately', () => {
  assert.equal(getWalkTimeLabel(120), '2–3 min');
  assert.equal(getWalkTimeLabel(200), '2–3 min');
  assert.equal(getWalkTimeLabel(250), '3–4 min');
  assert.equal(getWalkTimeLabel(350), '4–5 min');
  assert.equal(getWalkTimeLabel(450), '5–7 min');
  assert.equal(getWalkTimeLabel(600), '7–9 min');
  assert.equal(getWalkTimeLabel(650), '7–9 min');
});

test('distance engine sorts nearest canteen first for all 5 demo hostels', () => {
  const state = createSeedState();

  const boysA = state.locations.find((l) => l.name === 'Boys Hostel A')!;
  const sortedA = sortCanteensByLocation(state.canteens, boysA);
  assert.deepEqual(
    sortedA.map((s) => `${s.canteen.name}:${s.distanceMeters}`),
    ['Main Canteen:180', 'Food Court:320', 'Hostel Canteen:450', 'Cafe Corner:600']
  );

  const boysB = state.locations.find((l) => l.name === 'Boys Hostel B')!;
  const sortedB = sortCanteensByLocation(state.canteens, boysB);
  assert.equal(sortedB[0].canteen.name, 'Food Court');
  assert.equal(sortedB[0].distanceMeters, 150);

  const boysC = state.locations.find((l) => l.name === 'Boys Hostel C')!;
  const sortedC = sortCanteensByLocation(state.canteens, boysC);
  assert.equal(sortedC[0].canteen.name, 'Hostel Canteen');
  assert.equal(sortedC[0].distanceMeters, 120);

  const girlsA = state.locations.find((l) => l.name === 'Girls Hostel A')!;
  const sortedGA = sortCanteensByLocation(state.canteens, girlsA);
  assert.equal(sortedGA[0].canteen.name, 'Cafe Corner');
  assert.equal(sortedGA[0].distanceMeters, 160);

  const girlsB = state.locations.find((l) => l.name === 'Girls Hostel B')!;
  const sortedGB = sortCanteensByLocation(state.canteens, girlsB);
  assert.equal(sortedGB[0].canteen.name, 'Cafe Corner');
  assert.equal(sortedGB[0].distanceMeters, 220);
});

test('loyalty points follow ₹100->5 pts and ₹500+->50 pts immediate gift unlock', () => {
  assert.equal(calculateOrderPoints(99), 0);
  assert.equal(calculateOrderPoints(100), 5);
  assert.equal(calculateOrderPoints(299), 10);
  assert.equal(calculateOrderPoints(499), 20);
  assert.equal(calculateOrderPoints(500), 50);
  assert.equal(calculateOrderPoints(680), 50);

  assert.equal(canClaimFreeGift(49), false);
  assert.equal(canClaimFreeGift(50), true);
  assert.equal(canClaimFreeGift(55), true);
});

test('strict role isolation separates canteens and strips student private data', () => {
  const state = createSeedState();
  const canteen1Staff = state.users.find((u) => u.username === 'canteen1')!;
  const canteen2Staff = state.users.find((u) => u.username === 'canteen2')!;
  const student1 = state.users.find((u) => u.username === 'student1')!;
  const admin1 = state.users.find((u) => u.username === 'admin1')!;

  assert.equal(canAccessCanteen(canteen1Staff, 'canteen1'), true);
  assert.equal(canAccessCanteen(canteen1Staff, 'canteen2'), false);
  assert.equal(canAccessCanteen(canteen2Staff, 'canteen1'), false);
  assert.equal(canAccessCanteen(student1, 'canteen1'), false);
  assert.equal(canAccessCanteen(admin1, 'canteen2'), true);

  const staffOrders = getVisibleOrdersForCanteenStaff(canteen1Staff, state.orders);
  assert.ok(staffOrders.length > 0);
  assert.ok(staffOrders.every((o) => o.canteenId === 'canteen1'));
  assert.equal('studentId' in staffOrders[0], false);
  assert.equal('studentName' in staffOrders[0], false);
  assert.equal('pointsEarned' in staffOrders[0], false);

  const staffMenu = getVisibleMenuForCanteenStaff(canteen1Staff, state.menuItems);
  assert.equal(staffMenu.length, 10);
  assert.ok(staffMenu.every((m) => m.canteenId === 'canteen1'));

  const student1Orders = getVisibleOrdersForStudent(student1, state.orders);
  assert.ok(student1Orders.length > 0);
  assert.ok(student1Orders.every((o) => o.studentId === student1.id));
});

test('order validation blocks empty carts, out-of-stock items, and suspended canteens', () => {
  const state = createSeedState();
  const cafe = state.canteens.find((c) => c.id === 'canteen4')!;
  const outOfStockSamosa = state.menuItems.find((m) => m.id === 'cc_samosa')!;
  const latte = state.menuItems.find((m) => m.id === 'cc_iced_latte')!;

  assert.equal(validateOrderSubmission([], cafe, state.menuItems).valid, false);

  const oosResult = validateOrderSubmission(
    [
      {
        menuItemId: outOfStockSamosa.id,
        canteenId: cafe.id,
        name: outOfStockSamosa.name,
        price: outOfStockSamosa.price,
        quantity: 1,
        dietary: outOfStockSamosa.dietary,
        prepMinutes: outOfStockSamosa.prepMinutes,
      },
    ],
    cafe,
    state.menuItems
  );
  assert.equal(oosResult.valid, false);

  const suspendedCafe = { ...cafe, status: 'suspended' as const };
  const suspResult = validateOrderSubmission(
    [
      {
        menuItemId: latte.id,
        canteenId: cafe.id,
        name: latte.name,
        price: latte.price,
        quantity: 1,
        dietary: latte.dietary,
        prepMinutes: latte.prepMinutes,
      },
    ],
    suspendedCafe,
    state.menuItems
  );
  assert.equal(suspResult.valid, false);
});

test('order cancellation is allowed ONLY in Order Placed stage', () => {
  assert.equal(canCancelOrder({ stage: 'Order Placed' }), true);
  assert.equal(canCancelOrder({ stage: 'Accepted' }), false);
  assert.equal(canCancelOrder({ stage: 'Preparing' }), false);
  assert.equal(canCancelOrder({ stage: 'Ready for Pickup' }), false);
  assert.equal(canCancelOrder({ stage: 'Collected' }), false);
});

test('finance summary, wait time buffers, compare prices, rush hour, and QR matrix compute accurately', () => {
  const state = createSeedState();
  const mainCanteen = state.canteens.find((c) => c.id === 'canteen1')!;

  const finance = computeCanteenFinance('canteen1', state.orders, state.canteenExpenses);
  assert.equal(finance.onlineRevenue, 515);
  assert.equal(finance.pendingCod, 110);
  assert.equal(finance.cashCollectedCod, 0);
  assert.equal(finance.manualCashExpenses, 275);
  assert.equal(finance.netCanteenBalance, 515 - 275);

  const baseWait = calculateEstimatedPrepMinutes(mainCanteen, [{ prepMinutes: 6, quantity: 1 }], 3);
  const bufferedWait = calculateEstimatedPrepMinutes(
    { ...mainCanteen, delayBufferMinutes: 10 },
    [{ prepMinutes: 6, quantity: 1 }],
    3
  );
  assert.equal(bufferedWait - baseWait, 10);

  const compareRows = buildPriceComparisonMatrix(state.canteens, state.menuItems);
  assert.equal(compareRows.length, 6);
  const samosaRow = compareRows.find((r) => r.sharedKey === 'samosa')!;
  assert.equal(samosaRow.lowestPrice, 20);
  assert.equal(samosaRow.highestPrice, 30);

  const rush = getRushHourStatus(state.orders, state.canteens);
  assert.ok(['Low', 'Moderate', 'Peak Rush'].includes(rush.level));

  const qr = generateQrMatrix('QUICKBITE|MC-101|canteen1|115|PAID');
  assert.equal(qr.length, 21);
  assert.equal(qr[0].length, 21);
});

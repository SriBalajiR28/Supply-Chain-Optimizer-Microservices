const Order = require('../models/Order');

/**
 * Populates the MongoDB "orders" collection with 3 realistic sample orders on first run
 * so dashboard charts and AI telemetry are immediately populated.
 */
async function seedOrdersIfEmpty() {
  const count = await Order.countDocuments();
  if (count > 0) return;

  await Order.insertMany([
    {
      orderNumber: 'ORD-20261120-A101',
      customerName: 'Metro Mobile Retail LLC',
      customerEmail: 'procurement@metromobile.com',
      warehouseCode: 'WH-WEST',
      items: [
        {
          sku: 'SKU-1001',
          productName: 'iPhone 16 Pro Max (256GB)',
          quantity: 10,
          unitPrice: 1199.0,
          lineTotal: 11990.0,
        },
        {
          sku: 'SKU-1002',
          productName: 'Samsung Galaxy S25 Ultra',
          quantity: 8,
          unitPrice: 1099.0,
          lineTotal: 8792.0,
        },
      ],
      totalAmount: 20782.0,
      status: 'SHIPPED',
      priority: 'EXPRESS',
      shippingAddress: '450 Market St, San Jose, CA 95110',
      notes: 'Priority flagship smartphone store restock',
      createdBy: 'scm@supplychain.ai',
    },
    {
      orderNumber: 'ORD-20261123-B204',
      customerName: 'Urban Workspace Outfitters',
      customerEmail: 'ops@urbanworkspace.com',
      warehouseCode: 'WH-EAST',
      items: [
        {
          sku: 'SKU-1003',
          productName: 'Ergonomic Mesh Office Chair',
          quantity: 12,
          unitPrice: 349.0,
          lineTotal: 4188.0,
        },
        {
          sku: 'SKU-1005',
          productName: 'MacBook Air M4 (15-inch)',
          quantity: 4,
          unitPrice: 1399.0,
          lineTotal: 5596.0,
        },
      ],
      totalAmount: 9784.0,
      status: 'PROCESSING',
      priority: 'URGENT',
      shippingAddress: '88 Hudson Blvd, Newark, NJ 07114',
      notes: 'Corporate office setup delivery before 5 PM',
      createdBy: 'admin@supplychain.ai',
    },
    {
      orderNumber: 'ORD-20261125-C309',
      customerName: 'Lone Star Home & Tech',
      customerEmail: 'supply@lonestarhome.com',
      warehouseCode: 'WH-CENTRAL',
      items: [
        {
          sku: 'SKU-1004',
          productName: 'Oak Standing Work Desk (60")',
          quantity: 6,
          unitPrice: 520.0,
          lineTotal: 3120.0,
        },
        {
          sku: 'SKU-1006',
          productName: 'Sony 55" 4K Smart OLED TV',
          quantity: 5,
          unitPrice: 1290.0,
          lineTotal: 6450.0,
        },
      ],
      totalAmount: 9570.0,
      status: 'DELIVERED',
      priority: 'STANDARD',
      shippingAddress: '1200 Commerce Way, Dallas, TX 75241',
      notes: 'Standard showroom delivery',
      createdBy: 'warehouse@supplychain.ai',
    },
  ]);

  console.log('[order-service] Seeded initial orders');
}

module.exports = seedOrdersIfEmpty;

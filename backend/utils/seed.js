const bcrypt = require('bcryptjs');
const { db } = require('../config/db');

function seedPromosIfEmpty() {
  const promoCount = db.prepare('SELECT COUNT(*) AS count FROM promo_codes').get().count;
  if (promoCount > 0) return;

  const insertPromo = db.prepare(`
    INSERT INTO promo_codes (code, discount_type, discount_value, min_order, max_discount, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);

  insertPromo.run('WELCOME15', 'percent', 15, 0, 200);
  insertPromo.run('HOMECARE50', 'fixed', 50, 300, null);
  insertPromo.run('VIP20', 'percent', 20, 500, 350);
}

function seedIfEmpty() {
  const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existingUsers.count > 0) {
    seedPromosIfEmpty();
    db.exec(`
      UPDATE users SET specialty = 'Plumber & HVAC' WHERE email = 'provider@homecare.com' AND (specialty IS NULL OR specialty = '');
      UPDATE users SET specialty = 'Cleaning & Painting' WHERE email = 'sara@homecare.com' AND (specialty IS NULL OR specialty = '');
      UPDATE users SET specialty = 'Electrician & Carpenter' WHERE email = 'karim@homecare.com' AND (specialty IS NULL OR specialty = '');
    `);
    return false;
  }

  const hash = (pw) => bcrypt.hashSync(pw, 10);

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, phone, address, role, specialty, bio)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const adminId = Number(
    insertUser.run(
      'System Admin',
      'admin@homecare.com',
      hash('admin123'),
      '+20 100 000 0001',
      'New Cairo, Egypt',
      'admin',
      '',
      'Platform administrator overseeing HomeCare operations.'
    ).lastInsertRowid
  );

  const provider1Id = Number(
    insertUser.run(
      'Ahmed Hassan',
      'provider@homecare.com',
      hash('provider123'),
      '+20 101 234 5678',
      'Maadi, Cairo',
      'provider',
      'Plumber & HVAC',
      'Certified master plumber & HVAC technician with 10+ years of residential experience.'
    ).lastInsertRowid
  );

  const provider2Id = Number(
    insertUser.run(
      'Sara El-Sayed',
      'sara@homecare.com',
      hash('provider123'),
      '+20 102 345 6789',
      'Zamalek, Cairo',
      'provider',
      'Cleaning & Painting',
      'Professional home cleaning & interior detailing specialist.'
    ).lastInsertRowid
  );

  const provider3Id = Number(
    insertUser.run(
      'Karim Mansour',
      'karim@homecare.com',
      hash('provider123'),
      '+20 109 876 5432',
      'Nasr City, Cairo',
      'provider',
      'Electrician & Carpenter',
      'Licensed electrician, smart home installer, and custom carpenter.'
    ).lastInsertRowid
  );

  const customer1Id = Number(
    insertUser.run(
      'Zeyad Mohamed',
      'customer@homecare.com',
      hash('customer123'),
      '+20 111 222 3334',
      'Fifth Settlement, New Cairo',
      'customer',
      '',
      'Homeowner in New Cairo.'
    ).lastInsertRowid
  );

  const customer2Id = Number(
    insertUser.run(
      'Nourhan Adel',
      'nourhan@homecare.com',
      hash('customer123'),
      '+20 112 555 6677',
      'Sheikh Zayed, Giza',
      'customer',
      '',
      'Apartment resident.'
    ).lastInsertRowid
  );

  const insertCategory = db.prepare(`
    INSERT INTO categories (name, slug, icon, description)
    VALUES (?, ?, ?, ?)
  `);

  const categories = [
    ['Plumbing', 'plumbing', '🚰', 'Pipe repairs, leak detection, faucet & water heater installation'],
    ['Electrical', 'electrical', '⚡', 'Wiring, lighting, circuit breakers, and smart home setups'],
    ['Cleaning', 'cleaning', '✨', 'Deep home cleaning, kitchen sanitization, and upholstery care'],
    ['AC & HVAC', 'ac-hvac', '❄️', 'AC servicing, gas refill, installation, and cooling repairs'],
    ['Carpentry', 'carpentry', '🪚', 'Furniture assembly, door repair, and custom woodwork'],
    ['Painting', 'painting', '🎨', 'Interior & exterior wall painting, touch-ups, and wallpaper']
  ];

  const catIds = {};
  for (const [name, slug, icon, desc] of categories) {
    catIds[slug] = Number(insertCategory.run(name, slug, icon, desc).lastInsertRowid);
  }

  const insertService = db.prepare(`
    INSERT INTO services (provider_id, category_id, title, description, price, duration_minutes, location, image_url, rating_avg, rating_count, is_available)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const servicesData = [
    [
      provider1Id,
      catIds['plumbing'],
      'Emergency Leak Repair & Pipe Fixing',
      'Fast inspection and repair of kitchen, bathroom, or concealed water pipe leaks with 90-day workmanship warranty.',
      350,
      60,
      'Cairo & Giza',
      'https://images.unsplash.com/photo-1585704032915-c3400ca199e7?auto=format&fit=crop&w=800&q=80',
      5.0,
      2
    ],
    [
      provider1Id,
      catIds['plumbing'],
      'Water Heater Installation & Maintenance',
      'Safe installation or servicing of electric and gas water heaters including thermostat check and valve replacement.',
      500,
      90,
      'Cairo & Giza',
      'https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?auto=format&fit=crop&w=800&q=80',
      0,
      0
    ],
    [
      provider1Id,
      catIds['ac-hvac'],
      'Split AC Deep Cleaning & Gas Refill',
      'Complete indoor/outdoor coil chemical wash, drain unclogging, and R410A refrigerant top-up for peak cooling.',
      600,
      90,
      'New Cairo & Maadi',
      'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80',
      5.0,
      1
    ],
    [
      provider2Id,
      catIds['cleaning'],
      'Full Apartment Deep Cleaning',
      'Comprehensive top-to-bottom cleaning for up to 3 bedrooms including floors, bathrooms, kitchen degreasing, and windows.',
      750,
      180,
      'All Cairo',
      'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80',
      0,
      0
    ],
    [
      provider2Id,
      catIds['cleaning'],
      'Sofa & Carpet Steam Sanitization',
      'Eco-friendly hot water extraction and stain removal for fabric sofas, mattresses, and area rugs.',
      450,
      120,
      'Cairo & Sheikh Zayed',
      'https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?auto=format&fit=crop&w=800&q=80',
      0,
      0
    ],
    [
      provider3Id,
      catIds['electrical'],
      'Electrical Panel & Circuit Breaker Repair',
      'Diagnose tripping breakers, faulty sockets, and load balancing with certified safety testing.',
      400,
      60,
      'Cairo & Nasr City',
      'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=800&q=80',
      0,
      0
    ],
    [
      provider3Id,
      catIds['electrical'],
      'Smart Lighting & Chandelier Installation',
      'Mount chandeliers, LED strips, smart switches, and dimmer setups cleanly with concealed wiring.',
      550,
      90,
      'New Cairo & Zamalek',
      'https://images.unsplash.com/photo-1565814329452-e1efa11c5b89?auto=format&fit=crop&w=800&q=80',
      0,
      0
    ],
    [
      provider3Id,
      catIds['carpentry'],
      'IKEA & Custom Furniture Assembly',
      'Precision assembly of wardrobes, beds, TV units, and office desks plus wall anchoring.',
      300,
      75,
      'All Cairo',
      'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=800&q=80',
      0,
      0
    ],
    [
      provider2Id,
      catIds['painting'],
      'Room Repainting & Wall Touch-Up',
      'Smooth putty prep and two coats of premium washable matte paint for a single bedroom or living area.',
      950,
      240,
      'Cairo & Giza',
      'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=800&q=80',
      0,
      0
    ]
  ];

  const serviceIds = servicesData.map((s) => Number(insertService.run(...s).lastInsertRowid));

  seedPromosIfEmpty();

  const insertBooking = db.prepare(`
    INSERT INTO bookings (
      customer_id, service_id, provider_id, scheduled_date, scheduled_time,
      address, notes, subtotal_price, discount_amount, promo_code, total_price,
      status, payment_status, payment_method
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const booking1Id = Number(
    insertBooking.run(
      customer1Id,
      serviceIds[0],
      provider1Id,
      '2026-12-18',
      '10:00',
      'Villa 14, Fifth Settlement, New Cairo',
      'Under-sink pipe dripping steadily.',
      350,
      0,
      '',
      350,
      'completed',
      'paid',
      'card'
    ).lastInsertRowid
  );

  const booking2Id = Number(
    insertBooking.run(
      customer2Id,
      serviceIds[0],
      provider1Id,
      '2026-12-19',
      '14:00',
      'Compound Allegria, Sheikh Zayed',
      'Bathroom mixer leak.',
      350,
      0,
      '',
      350,
      'completed',
      'paid',
      'wallet'
    ).lastInsertRowid
  );

  const booking3Id = Number(
    insertBooking.run(
      customer1Id,
      serviceIds[2],
      provider1Id,
      '2026-12-20',
      '11:00',
      'Villa 14, Fifth Settlement, New Cairo',
      'Living room AC not cooling well.',
      600,
      50,
      'HOMECARE50',
      550,
      'completed',
      'paid',
      'card'
    ).lastInsertRowid
  );

  const booking4Id = Number(
    insertBooking.run(
      customer1Id,
      serviceIds[3],
      provider2Id,
      '2026-12-28',
      '09:00',
      'Villa 14, Fifth Settlement, New Cairo',
      'Please bring eco-friendly products.',
      750,
      0,
      '',
      750,
      'confirmed',
      'paid',
      'card'
    ).lastInsertRowid
  );

  const booking5Id = Number(
    insertBooking.run(
      customer2Id,
      serviceIds[1],
      provider1Id,
      '2026-12-29',
      '14:00',
      'Compound Allegria, Sheikh Zayed',
      'Electric water heater thermostat replacement.',
      500,
      0,
      '',
      500,
      'pending',
      'unpaid',
      ''
    ).lastInsertRowid
  );

  const insertReview = db.prepare(`
    INSERT INTO reviews (booking_id, customer_id, service_id, rating, comment, provider_reply, replied_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertReview.run(
    booking1Id,
    customer1Id,
    serviceIds[0],
    5,
    'Arrived on time and fixed the leak cleanly in 40 minutes!',
    'Thank you Zeyad! Glad we could get your kitchen pipe sorted quickly.',
    '2026-12-18 16:00:00'
  );
  insertReview.run(
    booking2Id,
    customer2Id,
    serviceIds[0],
    5,
    'Very professional and left the bathroom spotless.',
    '',
    null
  );
  insertReview.run(
    booking3Id,
    customer1Id,
    serviceIds[2],
    5,
    'AC is ice cold again. Highly recommended!',
    '',
    null
  );

  // Sample favorites for demo customer
  db.prepare('INSERT INTO favorites (user_id, service_id) VALUES (?, ?)').run(customer1Id, serviceIds[0]);
  db.prepare('INSERT INTO favorites (user_id, service_id) VALUES (?, ?)').run(customer1Id, serviceIds[3]);

  // Sample booking messages
  const insertMsg = db.prepare(`
    INSERT INTO booking_messages (booking_id, sender_id, message)
    VALUES (?, ?, ?)
  `);
  insertMsg.run(booking4Id, customer1Id, 'Hi Sara, compound gate entry pass will be ready under your name.');
  insertMsg.run(booking4Id, provider2Id, 'Thank you Zeyad! Our team will arrive at 09:00 AM sharp with eco-safe supplies.');

  // Sample notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, type, title, message, link_view, booking_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run(
    customer1Id,
    'booking_status',
    'Booking Confirmed',
    'Sara El-Sayed confirmed your "Full Apartment Deep Cleaning" appointment.',
    'bookings',
    booking4Id
  );
  insertNotif.run(
    customer1Id,
    'promo',
    'Promo Code Available',
    'Use code WELCOME15 for 15% off or HOMECARE50 for 50 EGP off bookings over 300 EGP!',
    'explore',
    null
  );
  insertNotif.run(
    provider1Id,
    'booking_new',
    'New Booking Request',
    'Nourhan Adel requested "Water Heater Installation & Maintenance" on 2026-12-29 at 14:00.',
    'provider',
    booking5Id
  );

  db.exec(`
    UPDATE services
    SET rating_avg = COALESCE((SELECT ROUND(AVG(rating), 1) FROM reviews WHERE reviews.service_id = services.id), 0),
        rating_count = (SELECT COUNT(*) FROM reviews WHERE reviews.service_id = services.id);
  `);

  console.log(`Database seeded successfully (adminId=${adminId}, services=${serviceIds.length}, bookings=5).`);
  return true;
}

if (require.main === module) {
  require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
  seedIfEmpty();
}

module.exports = { seedIfEmpty };

const bcrypt = require('bcryptjs');
const { db } = require('../config/db');

function seedIfEmpty() {
  const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existingUsers.count > 0) {
    return false;
  }

  const hash = (pw) => bcrypt.hashSync(pw, 10);

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, phone, address, role, bio)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const adminId = Number(
    insertUser.run(
      'System Admin',
      'admin@homecare.com',
      hash('admin123'),
      '+20 100 000 0001',
      'New Cairo, Egypt',
      'admin',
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
      4.9,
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
      4.8,
      1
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
      4.9,
      1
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
      4.7,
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
      4.8,
      1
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

  const insertBooking = db.prepare(`
    INSERT INTO bookings (customer_id, service_id, provider_id, scheduled_date, scheduled_time, address, notes, total_price, status, payment_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      'completed',
      'paid'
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
      'completed',
      'paid'
    ).lastInsertRowid
  );

  const booking3Id = Number(
    insertBooking.run(
      customer1Id,
      serviceIds[2],
      provider1Id,
      '2026-12-20',
      '12:00',
      'Villa 14, Fifth Settlement, New Cairo',
      'Living room AC not cooling well.',
      600,
      'completed',
      'paid'
    ).lastInsertRowid
  );

  const booking4Id = Number(
    insertBooking.run(
      customer1Id,
      serviceIds[3],
      provider2Id,
      '2026-12-24',
      '09:30',
      'Villa 14, Fifth Settlement, New Cairo',
      'Please bring eco-friendly products.',
      750,
      'confirmed',
      'paid'
    ).lastInsertRowid
  );

  insertBooking.run(
    customer2Id,
    serviceIds[5],
    provider3Id,
    '2026-12-25',
    '16:00',
    'Compound Allegria, Sheikh Zayed',
    'Kitchen circuit trips when oven is on.',
    400,
    'pending',
    'unpaid'
  );

  const insertReview = db.prepare(`
    INSERT INTO reviews (booking_id, customer_id, service_id, rating, comment)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertReview.run(booking1Id, customer1Id, serviceIds[0], 5, 'Arrived on time and fixed the leak cleanly in 40 minutes!');
  insertReview.run(booking2Id, customer2Id, serviceIds[0], 5, 'Very professional and left the bathroom spotless.');
  insertReview.run(booking3Id, customer1Id, serviceIds[2], 5, 'AC is ice cold again. Highly recommended!');

  // Keep rating_avg and rating_count strictly in sync with actual reviews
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

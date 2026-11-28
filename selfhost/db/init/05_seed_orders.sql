-- Appendix B seed data; dates are relative to the day the database is created
-- so the 30-day / 24-month rules can be tested.
insert into orders (order_number, customer_name, customer_email, product, purchase_date, amount_eur, delivery_status) values
  ('HT-10421', 'Мария Петрова',      'maria.petrova@example.com', 'HT Plug Mini (2 бр.)', current_date - 5,                             39.80, 'Delivered'),
  ('HT-10422', 'Георги Иванов',      'georgi.ivanov@example.com', 'HT Cam Outdoor',       current_date - 12,                           149.00, 'Delivered'),
  ('HT-10423', 'Елена Димитрова',    'elena.d@example.com',       'HT Thermo 2',          current_date - 45,                           129.00, 'Delivered'),
  ('HT-10424', 'Николай Стоянов',    'n.stoyanov@example.com',    'HT Hub + 3 сензора',   (current_date - interval '30 months')::date, 199.00, 'Delivered'),
  ('HT-10425', 'Anna Schmidt',       'anna.schmidt@example.de',   'HT Cam Indoor',        current_date - 3,                             59.00, 'In transit'),
  ('HT-10426', 'Иван Колев',         'ivan.kolev@example.com',    'HT Plug Mini',         current_date - 20,                            19.90, 'Delivered'),
  ('HT-10427', 'Десислава Маринова', 'desi.marinova@example.com', 'HT Thermo 2',          current_date - 8,                            129.00, 'Delivered'),
  ('HT-10428', 'Петър Георгиев',     'p.georgiev@example.com',    'HT Hub',               current_date - 2,                             89.00, 'Not shipped');

// Illustrative management snapshot, kept entirely in the frontend.
// This is separate from the editable CRM case and never calls an API.
export const rupees = amount => new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', maximumFractionDigits: 0}).format(amount);

const customers = [
  ['Patel Agro Exports', 'Morbi', 'Container fumigation'],
  ['Shreeji Ceramic Exports', 'Morbi', 'Container fumigation'],
  ['Kutch Grain Traders', 'Gandhidham', 'Godown fumigation'],
  ['Annapurna Foods', 'Rajkot', 'Warehouse treatment'],
  ['Saffron Kitchens', 'Ahmedabad', 'Restaurant pest control'],
  ['Surya Rice Exports', 'Mundra', 'Container fumigation'],
  ['Navkar Logistics', 'Kandla', 'Warehouse treatment'],
  ['Aashray Hospital', 'Rajkot', 'General pest control'],
  ['Tulsi Cotton Industries', 'Gondal', 'Godown fumigation'],
  ['Western Spices', 'Unjha', 'Warehouse treatment'],
  ['Girnar Food Products', 'Junagadh', 'General pest control'],
  ['Maruti Packaging', 'Morbi', 'Wood packaging treatment'],
  ['Ambika Cold Storage', 'Deesa', 'Warehouse treatment'],
  ['Narmada Flour Mills', 'Vadodara', 'Godown fumigation'],
  ['Urban Tadka Kitchens', 'Surat', 'Restaurant pest control'],
  ['Sagar Marine Exports', 'Veraval', 'Container fumigation'],
  ['Vardhman Grain Depot', 'Mehsana', 'Godown fumigation'],
  ['Pramukh Healthcare', 'Ahmedabad', 'General pest control'],
  ['Krishna Agri Commodities', 'Rajkot', 'Warehouse treatment'],
  ['Nilkanth Tiles', 'Morbi', 'Container fumigation'],
  ['Saraswati School', 'Jamnagar', 'General pest control'],
  ['Arihant Hospitality', 'Bhuj', 'General pest control'],
  ['Bharat Seed Processors', 'Amreli', 'Godown fumigation'],
  ['Dwarkesh Export House', 'Mundra', 'Container fumigation'],
];
const people = ['Hitesh Patel', 'Nirali Shah', 'Dhruv Mehta', 'Kavita Joshi', 'Pranav Desai', 'Jayesh Trivedi'];
const contactPhones=['9825116042','9879532841','9825094267','9879145038','9825713064','9879628140'];
const technicians = ['Sanjay Parmar', 'Imran Shaikh', 'Deepak Solanki', 'Bhavesh Patel', 'Mahesh Rathod', 'Vishal Chavda'];
const sources = ['Phone call', 'Website', 'Referral', 'Field enquiry'];
const enquirySources = [...Array(7).fill(sources[0]), ...Array(5).fill(sources[1]), ...Array(4).fill(sources[2]), ...Array(2).fill(sources[3])];

const jobs = customers.map(([customer, city, service], i) => {
  const minutes = 510 + i * 20;
  const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  return {id: `JOB-${1201 + i}`, title: customer, subtitle: `${city} · ${time}`, status: i < 6 ? 'Completed' : i < 14 ? 'In progress' : 'Scheduled', fields: [['Service', service], ['Location', city], ['Time', `${time} today`], ['Assigned technician', technicians[i % 6]], ['Scope', i === 0 ? '20 export containers' : service.includes('Container') ? '12 export containers' : 'Site treatment and inspection'], ['Coordinator', 'Neha Shah'], ['Next step', i < 6 ? 'Review completion documents' : i < 14 ? 'Complete checklist and site sign-off' : 'Confirm site readiness before departure']]};
});
const enquiries = customers.slice(0, 18).map(([customer, city, service], i) => ({id: `ENQ-${2101 + i}`, title: customer, onBehalf:'Company', phone:contactPhones[i % people.length], subtitle: `${city} · ${enquirySources[i]}`, status: i % 3 === 0 ? 'Follow-up due' : 'New enquiry', fields: [['Contact', people[i % people.length]], ['Phone',contactPhones[i % people.length]],['Customer type','Company'], ['Source', enquirySources[i]], ['Location', city], ['Requirement', service], ['CRM owner', i % 2 ? 'Arjun Mehta' : 'Riya Patel'], ['Next step', i % 3 === 0 ? 'Call today to confirm the requirement' : 'Review contact details and decide whether to create a lead']]}));
const payments = [
  ['INV-1081', 'Surya Rice Exports', 'Mundra', 180000, 'Overdue', 'Due 3 days ago'],
  ['INV-1084', 'Kutch Grain Traders', 'Gandhidham', 125000, 'Due today', 'Due today'],
  ['INV-1086', 'Annapurna Foods', 'Rajkot', 95000, 'Due today', 'Due today'],
  ['INV-1089', 'Saffron Kitchens', 'Ahmedabad', 80000, 'Upcoming', 'Due in 2 days'],
].map(([id, title, city, amount, status, due]) => ({id, title, amount, subtitle: `${rupees(amount)} · ${due}`, status, fields: [['Outstanding', rupees(amount)], ['Location', city], ['Payment terms', '15 days from invoice'], ['Accounts owner', 'Pooja Shah'], ['Next step', status === 'Overdue' ? 'Contact customer for payment confirmation' : 'Confirm payment date with customer']]}));
const stock = [
  ['STK-01', 'Protective gloves', 12, 30, 'pairs', 'PPE cabinet'],
  ['STK-02', 'Respirator cartridges', 8, 20, 'sets', 'Safety store'],
  ['STK-03', 'Container sealing tape', 14, 40, 'rolls', 'Dispatch store'],
  ['STK-04', 'Warning placards', 18, 50, 'pieces', 'Dispatch store'],
  ['STK-05', 'Inspection labels', 45, 100, 'pieces', 'Main store'],
].map(([id, title, quantity, minimum, unit, location]) => ({id, title, quantity, minimum, unit, subtitle: `${quantity} ${unit} available · minimum ${minimum}`, status: 'Low stock', fields: [['Available', `${quantity} ${unit}`], ['Minimum level', `${minimum} ${unit}`], ['Store location', location], ['Store owner', 'Nilesh Patel'], ['Next step', 'Review replenishment request with Purchase']]}));
const purchases = [
  ['PO-401', 'Safety equipment replenishment', 'Gujarat Safety Supplies', 38000, 'Approval needed', 'Protective gloves and respirator cartridges'],
  ['PO-402', 'Container consumables', 'Saurashtra Industrial Supply', 22500, 'Ordered', 'Sealing tape and warning placards'],
  ['PO-403', 'Inspection supplies', 'Rajkot Print & Pack', 8200, 'Awaiting delivery', 'Inspection labels and job stationery'],
  ['PO-404', 'Equipment servicing', 'Western Service Centre', 16500, 'Approval needed', 'Routine maintenance of inspection equipment'],
].map(([id, title, supplier, amount, status, scope]) => ({id, title, amount, subtitle: `${supplier} · ${rupees(amount)}`, status, fields: [['Supplier', supplier], ['Order value', rupees(amount)], ['Requirement', scope], ['Purchase owner', 'Chirag Shah'], ['Next step', status === 'Approval needed' ? 'Management review of purchase request' : status === 'Ordered' ? 'Confirm supplier dispatch date' : 'Store to verify quantity on receipt']]}));
const quotations = customers.slice(0, 6).map(([title, city, service], i) => ({id: `QT-${3101 + i}`, title, amount: [120000, 96000, 75000, 64000, 48000, 150000][i], subtitle: `${city} · ${service}`, status: ['Awaiting customer', 'Pending approval', 'Draft', 'Awaiting customer', 'Accepted', 'Awaiting customer'][i], fields: [['Quotation value', rupees([120000, 96000, 75000, 64000, 48000, 150000][i])], ['Sales owner', i % 2 ? 'Ananya Joshi' : 'Karan Shah'], ['Discount', i === 1 ? '15% · Sales Manager approval required' : '5%'], ['Scope', i === 0 ? 'Fumigation of 20 containers at Morbi' : service], ['Next step', i === 1 ? 'Sales Manager to review discount' : i === 4 ? 'Operations to confirm service schedule' : 'Follow up with customer on scope and acceptance']]}));
const channels = sources.map((title, i) => ({id: `SRC-${i + 1}`, title, subtitle: `${[7, 5, 4, 2][i]} pending enquiries`, status: 'Active', fields: [['Pending enquiries', String([7, 5, 4, 2][i])], ['Intake owner', 'CRM team'], ['Capture method', i === 1 ? 'Contact details from the existing website' : i === 0 ? 'CRM Executive records the conversation' : 'CRM Executive records the contact and source'], ['Next step', 'Review genuine requirements before creating leads']]}));
const teams = technicians.map((title, i) => ({id: `TECH-${i + 1}`, title, subtitle: '4 jobs assigned today', status: i < 2 ? 'On site' : 'On route', fields: [['Today’s jobs', jobs.filter((_, index) => index % 6 === i).map(job => `${job.id} · ${job.title}`).join('; ')], ['Supervisor', 'Neha Shah'], ['Equipment', 'Issued by Store'], ['Next step', 'Update own job checklist and record completion']]}));

const staff = [
 ['Riya Patel','CRM','CRM Executive','On duty'],
 ['Meera Desai','CRM','CRM Manager','On duty'],
 ['Arjun Mehta','CRM','CRM Executive','On leave'],
 ['Karan Shah','Sales','Sales Executive','On duty'],
 ['Vikram Rao','Sales','Sales Manager','On duty'],
 ['Neha Joshi','Sales','Sales Executive','On duty'],
 ['Chirag Shah','Purchase','Purchase coordinator','On duty'],
 ['Nilesh Patel','Store','Store manager','On duty'],
 ['Neha Shah','Operations','Operations coordinator','On duty'],
 ...technicians.map(name=>[name,'Technician','Field technician','On duty']),
 ['Pooja Shah','Accounts','Accounts executive','On duty'],
 ['Aditi Shah','Administration','Administrator','On duty'],
 ['Kavya Trivedi','HR','HR coordinator','Weekly off'],
].map(([title,department,designation,status],index)=>({id:`EMP-${String(index+1).padStart(3,'0')}`,title,subtitle:`${department} / ${designation}`,status,fields:[['Department',department],['Role',designation],['Branch','West / Gujarat'],['Attendance',status],['Next step',status==='On duty'?'Review assignments and attendance for today':'Coordinate coverage with the department manager']]}));

export const COLLECTIONS = {
  people: {title:'Team availability',description:'Staff, departments and attendance at a glance.',rows:staff},
  jobs: {title: 'Today’s jobs', description: 'Service work across all branches today.', rows: jobs},
  enquiries: {title: 'Pending enquiries', description: 'Conversations waiting for CRM review or follow-up.', rows: enquiries},
  payments: {title: 'Pending payments', description: 'Outstanding customer invoices and the next collection step.', rows: payments},
  stock: {title: 'Low-stock alerts', description: 'Items below the minimum stock level.', rows: stock},
  purchases: {title: 'Purchase orders', description: 'Replenishment, supplier commitments and approvals.', rows: purchases},
  quotations: {title: 'Sales quotations', description: 'Customer proposals, decisions and discount approvals.', rows: quotations},
  channels: {title: 'Marketing sources', description: 'Where enquiries enter the business.', rows: channels},
  teams: {title: 'Technician assignments', description: 'People, their assigned work and the next update.', rows: teams},
};
export const MANAGEMENT_METRICS = [
  {id: 'jobs', label: 'Today’s jobs', value: String(jobs.length), hint: 'View schedule', tone: 'blue'},
  {id: 'enquiries', label: 'Pending enquiries', value: String(enquiries.length), hint: 'Review intake', tone: 'teal'},
  {id: 'payments', label: 'Pending payments', value: `₹${(payments.reduce((sum, row) => sum + row.amount, 0) / 100000).toFixed(1)}L`, hint: 'View receivables', tone: 'dark'},
  {id: 'stock', label: 'Low-stock alerts', value: String(stock.length), hint: 'Check stock', tone: 'yellow'},
];
export const DEPARTMENTS = [
  {id:'crm',name:'CRM',caption:'Enquiries & follow-ups',collection:'enquiries',stats:[['Pending enquiries','18'],['Follow-ups due','6']],summary:'Review conversations, follow up and send genuine requirements directly to Sales.'},
  {id:'sales',name:'Sales',caption:'Quotations & customer decisions',collection:'quotations',stats:[['Pipeline value',rupees(quotations.filter(row=>row.status!=='Accepted').reduce((sum,row)=>sum+row.amount,0))],['Approval waiting','1']],summary:'Prepare quotations, arrange visits and follow customer decisions.'},
  {id:'purchase',name:'Purchase',caption:'Suppliers & replenishment',collection:'purchases',stats:[['Open orders','4'],['Approvals needed','2']],summary:'Review replenishment requests, coordinate suppliers and track incoming deliveries.'},
  {id:'store',name:'Store',caption:'Stock & material availability',collection:'stock',stats:[['Low-stock items','5'],['Jobs supported today','24']],summary:'Keep materials ready for planned work and flag items that need replenishment.'},
  {id:'operations',name:'Operations',caption:'Job planning & scheduling',collection:'jobs',stats:[['Today’s jobs','24'],['In progress','8']],summary:'Plan accepted work, coordinate site readiness and assign technicians.'},
  {id:'hr',name:'HR',caption:'People & attendance',collection:'people',stats:[['Staff members',String(staff.length)],['Available today',String(staff.filter(person=>person.status==='On duty').length)]],summary:'Check staff attendance, availability and department coverage.'},
  {id:'technician',name:'Technician',caption:'Assignments & execution',collection:'teams',stats:[['Technicians on duty','6'],['Completed jobs','6']],summary:'Review assigned jobs, checklists and completion status.'},
];

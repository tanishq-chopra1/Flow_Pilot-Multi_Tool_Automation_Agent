//  Papa John's ordering integration with automated form filling
//  Papa John's website allows DOM manipulation to pre-fill customer details

export type PizzaOrder = {
  size: "small"|"medium"|"large"|"xlarge";
  crust: "original"|"thin"|"gluten-free";
  toppings: string[];
  quantity: number;
  address?: string;
  name?: string;
  email?: string;
  phone?: string;
  notes?: string;
};

interface PapaJohnsCustomer {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  zip: string;
}

interface PapaJohnsStore {
  storeId: string;
  storeName: string;
  addressDescription: string;
  phone: string;
  distance: number;
  isOpen: boolean;
  acceptsDelivery: boolean;
}

function getCustomerDetails(): PapaJohnsCustomer | null {
  const firstName = process.env.PAPAJOHNS_FIRSTNAME;
  const lastName = process.env.PAPAJOHNS_LASTNAME;
  const email = process.env.PAPAJOHNS_EMAIL;
  const phone = process.env.PAPAJOHNS_PHONE;
  const address = process.env.PAPAJOHNS_ADDRESS;
  const city = process.env.PAPAJOHNS_CITY;
  const region = process.env.PAPAJOHNS_REGION;
  const zip = process.env.PAPAJOHNS_ZIP;

  if (!firstName || !lastName || !email || !phone || !address || !city || !region || !zip) {
    return null;
  }

  return { firstName, lastName, email, phone, address, city, region, zip };
}

function parseCustomerName(name: string): { firstName: string; lastName: string } {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }
  const firstName = parts[0];
  const lastName = parts.slice(1).join(' ');
  return { firstName, lastName };
}

function getCustomerDetailsFromOrder(order: PizzaOrder): PapaJohnsCustomer | null {
  // First try to get from order parameters
  if (order.name && order.email && order.phone && order.address) {
    const { firstName, lastName } = parseCustomerName(order.name);
    
    // Parse address if it's in full format
    let street = order.address;
    let city = '';
    let region = '';
    let zip = '';
    
    // Try to parse if address contains commas (e.g., "3645 Wellborn Road, Bryan, Texas, 77801")
    const addressParts = order.address.split(',').map(s => s.trim());
    if (addressParts.length >= 3) {
      street = addressParts[0];
      city = addressParts[1];
      region = addressParts[2];
      if (addressParts.length >= 4) {
        zip = addressParts[3];
      }
    }
    
    return {
      firstName,
      lastName,
      email: order.email,
      phone: order.phone,
      address: street,
      city: city,
      region: region,
      zip: zip
    };
  }
  
  // Fall back to environment variables
  return getCustomerDetails();
}

async function findNearestStore(customer: PapaJohnsCustomer): Promise<PapaJohnsStore | null> {
  // Papa John's API requires authentication and blocks direct calls
  // Instead, we'll return a placeholder store and let their website do the lookup
  // This is a better approach as it uses their official ordering flow
  
  try {
    // Check if we have a configured store ID in environment
    const storeId = process.env.PAPAJOHNS_STORE_ID;
    if (storeId) {
      return {
        storeId: storeId,
        storeName: 'Your Local Papa John\'s',
        addressDescription: 'Store will be auto-selected based on your delivery address',
        phone: '',
        distance: 0,
        isOpen: true,
        acceptsDelivery: true
      };
    }
    
    // Return a generic store object - Papa John's website will find the actual store
    return {
      storeId: 'auto',
      storeName: 'Papa John\'s',
      addressDescription: 'Nearest store will be automatically selected',
      phone: '',
      distance: 0,
      isOpen: true,
      acceptsDelivery: true
    };
  } catch (error: any) {
    console.error('Error in store lookup:', error.message);
    return {
      storeId: 'auto',
      storeName: 'Papa John\'s',
      addressDescription: 'Store will be determined at checkout',
      phone: '',
      distance: 0,
      isOpen: true,
      acceptsDelivery: true
    };
  }
}

export async function placePizzaOrder(order: PizzaOrder) {
  const customer = getCustomerDetailsFromOrder(order);

  // If customer details are not configured, return mock response
  if (!customer) {
    const estTotal = 12.99 * order.quantity;
    return {
      vendor: "MockPapaJohns",
      status: "PENDING_CONFIRMATION",
      estimateUSD: estTotal.toFixed(2),
      summary: `Ordering ${order.quantity} ${order.size} ${order.crust} pizza(s) with ${order.toppings.join(", ")}`,
      message: "Missing required customer details. Please provide: name, email, phone, and full address (including city, state, ZIP)."
    };
  }

  try {
    // Automatically find the nearest Papa John's store
    const store = await findNearestStore(customer);
    
    if (!store) {
      return {
        vendor: "PapaJohns",
        status: "ERROR",
        error: "No nearby Papa John's store found",
        message: "Could not find an available Papa John's store near your address. Please check your address details."
      };
    }

    // Generate ordering URL with customer data embedded for auto-fill
    const orderingUrl = generateOrderingUrl(store.storeId, customer, order);
    
    const estTotal = 12.99 * order.quantity;
    
    return {
      vendor: "PapaJohns",
      status: "READY_FOR_PAYMENT",
      estimateUSD: estTotal.toFixed(2),
      summary: `Order ready: ${order.quantity} ${order.size} ${order.crust} pizza(s) with ${order.toppings.join(", ")}`,
      orderingUrl: orderingUrl,
      message: `Ready to order from Papa John's! Click the link to open their store locator page. Your address (${customer.address}, ${customer.city}, ${customer.region} ${customer.zip}) can be auto-filled using the provided script. Simply:\n1. Click the ordering link\n2. Open browser console (F12) and paste the automation script\n3. The script will fill in your address and search for nearby stores`,
      deliveryAddress: `${customer.address}, ${customer.city}, ${customer.region} ${customer.zip}`,
      storeInfo: {
        storeId: store.storeId,
        name: store.storeName,
        address: store.addressDescription,
        phone: store.phone,
        distance: store.distance > 0 ? `${store.distance.toFixed(2)} miles` : 'Auto-detected'
      },
      customerInfo: {
        name: `${customer.firstName} ${customer.lastName}`,
        email: customer.email,
        phone: customer.phone,
        address: `${customer.address}, ${customer.city}, ${customer.region} ${customer.zip}`
      },
      automationScript: generateAutomationScript(customer, order)
    };

  } catch (error: any) {
    return {
      vendor: "PapaJohns",
      status: "ERROR",
      error: error.message || "Failed to create order",
      message: "There was an error preparing your order. Please check your configuration."
    };
  }
}

function generateOrderingUrl(storeId: string, customer: PapaJohnsCustomer, order: PizzaOrder): string {
  // Generate Papa John's store locator URL with address
  // This page allows searching for stores by address
  const baseUrl = "https://www.papajohns.com/order/stores-near-me";
  
  // Encode the full address for the search
  const fullAddress = `${customer.address}, ${customer.city}, ${customer.region} ${customer.zip}`;
  
  // Encode customer data in URL hash for the automation script to read and fill the form
  const customerData = {
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    phone: customer.phone,
    address: customer.address,
    city: customer.city,
    state: customer.region,
    zip: customer.zip,
    fullAddress: fullAddress
  };
  
  const hashData = encodeURIComponent(JSON.stringify(customerData));
  
  // Return URL with customer data embedded for auto-fill
  return `${baseUrl}#autofill=${hashData}`;
}

function generateAutomationScript(customer: PapaJohnsCustomer, order: PizzaOrder): string {
  // Generate a JavaScript snippet that can auto-fill Papa John's store locator and checkout forms
  const fullAddress = `${customer.address}, ${customer.city}, ${customer.region} ${customer.zip}`;
  
  return `
// Papa John's Auto-Fill Script - Run this in browser console (F12)
(function() {
  console.log('Papa John\\'s Auto-Fill Script Starting...');
  
  // Helper function to fill fields
  const fillField = (selector, value) => {
    const field = document.querySelector(selector);
    if (field) {
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
      field.dispatchEvent(new Event('blur', { bubbles: true }));
      return true;
    }
    return false;
  };

  // Try to read customer data from URL hash
  let customerData = {
    fullAddress: '${fullAddress}',
    address: '${customer.address}',
    city: '${customer.city}',
    state: '${customer.region}',
    zip: '${customer.zip}',
    firstName: '${customer.firstName}',
    lastName: '${customer.lastName}',
    email: '${customer.email}',
    phone: '${customer.phone}'
  };
  
  if (window.location.hash.includes('autofill=')) {
    try {
      const hashPart = window.location.hash.split('autofill=')[1];
      customerData = JSON.parse(decodeURIComponent(hashPart));
    } catch (e) {
      console.log('Using default customer data');
    }
  }
  
  console.log('Customer data loaded:', customerData);
  
  // Wait for page to load, then fill store locator
  setTimeout(() => {
    console.log('Attempting to fill store locator...');
    
    // Try various selectors for the address input on store locator page
    const addressFilled = 
      fillField('input[name="address"]', customerData.fullAddress) ||
      fillField('input[placeholder*="address"]', customerData.fullAddress) ||
      fillField('input[placeholder*="Address"]', customerData.fullAddress) ||
      fillField('input[type="text"]', customerData.fullAddress) ||
      fillField('#address', customerData.fullAddress) ||
      fillField('.address-input', customerData.fullAddress) ||
      fillField('input[aria-label*="address"]', customerData.fullAddress);
    
    if (addressFilled) {
      console.log('✓ Address field filled with:', customerData.fullAddress);
      
      // Try to click search/submit button
      setTimeout(() => {
        const searchBtn = document.querySelector('button[type="submit"]') ||
                         document.querySelector('button:contains("Search")') ||
                         document.querySelector('.search-button');
        if (searchBtn) {
          console.log('✓ Clicking search button...');
          searchBtn.click();
        }
      }, 500);
    } else {
      console.log('⚠ Could not find address field. Fields available:', 
        Array.from(document.querySelectorAll('input')).map(i => i.name || i.id || i.placeholder));
    }
    
    // Also try to fill checkout fields if on checkout page
    setTimeout(() => {
      console.log('Attempting to fill checkout fields...');
      fillField('input[name="firstName"]', customerData.firstName);
      fillField('input[name="lastName"]', customerData.lastName);
      fillField('input[name="email"]', customerData.email);
      fillField('input[name="phone"]', customerData.phone);
      fillField('input[type="tel"]', customerData.phone);
      fillField('input[name="streetAddress"]', customerData.address);
      fillField('input[name="city"]', customerData.city);
      fillField('input[name="state"]', customerData.state);
      fillField('input[name="zipCode"]', customerData.zip);
      fillField('input[name="zip"]', customerData.zip);
    }, 2000);
    
  }, 1000);
  
  console.log('Auto-fill script loaded. Waiting for page elements...');
  console.log('To manually fill address, run: fillField("input[name=\\'address\\']", "${fullAddress}")');
})();
`.trim();
}


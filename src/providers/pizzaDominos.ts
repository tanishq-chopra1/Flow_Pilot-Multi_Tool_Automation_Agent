//  Domino's ordering integration with two modes:
//  1. Simple mode: Prepare order details, user completes on website
//  2. Full mode: Currently disabled due to pizzapi compatibility issues with Node.js v22+

// @ts-ignore - pizzapi doesn't have types (currently unused due to compatibility issues)
// import pizzapi from 'pizzapi';
import axios from 'axios';

interface PizzaOrder {
  orderMode: 'simple' | 'full';
  size: 'small' | 'medium' | 'large';
  crust: 'handtossed' | 'thin' | 'pan';
  toppings: string[];
  quantity: number;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  cardNumber?: string;
  cardExpiration?: string;
  cardCVV?: string;
  billingZip?: string;
}

interface DominosCustomer {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  zip: string;
}

interface DominosStore {
  storeId: string;
  storeName: string;
  addressDescription: string;
  phone: string;
  distance: number;
  isOnline: boolean;
  isDeliveryStore: boolean;
}

function getCustomerDetails(): DominosCustomer | null {
  const firstName = process.env.DOMINOS_FIRSTNAME;
  const lastName = process.env.DOMINOS_LASTNAME;
  const email = process.env.DOMINOS_EMAIL;
  const phone = process.env.DOMINOS_PHONE;
  const address = process.env.DOMINOS_ADDRESS;
  const city = process.env.DOMINOS_CITY;
  const region = process.env.DOMINOS_REGION;
  const zip = process.env.DOMINOS_ZIP;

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

function getCustomerDetailsFromOrder(order: PizzaOrder): DominosCustomer | null {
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

async function findNearestStore(customer: DominosCustomer): Promise<DominosStore | null> {
  try {
    // Domino's Store Locator API endpoint
    const addressString = `${customer.address}, ${customer.city}, ${customer.region} ${customer.zip}`;
    
    // Use Domino's API to find stores near the address
    const response = await axios.get('https://order.dominos.com/power/store-locator', {
      params: {
        s: addressString,
        type: 'Delivery'
      },
      headers: {
        'Content-Type': 'application/json',
        'DPZ-Market': 'UNITED_STATES'
      }
    });

    if (response.data?.Stores?.length > 0) {
      const stores = response.data.Stores;
      
      // Filter for online delivery stores and sort by distance
      const availableStores = stores
        .filter((store: any) => store.IsOnlineCapable && store.ServiceIsOpen?.Delivery)
        .sort((a: any, b: any) => (a.MinDistance || 0) - (b.MinDistance || 0));

      if (availableStores.length > 0) {
        const nearestStore = availableStores[0];
        return {
          storeId: nearestStore.StoreID,
          storeName: nearestStore.StoreName || '',
          addressDescription: nearestStore.AddressDescription || '',
          phone: nearestStore.Phone || '',
          distance: nearestStore.MinDistance || 0,
          isOnline: nearestStore.IsOnlineCapable || false,
          isDeliveryStore: nearestStore.ServiceIsOpen?.Delivery || false
        };
      }
    }

    return null;
  } catch (error: any) {
    console.error('Error finding nearest Domino\'s store:', error.message);
    // Fallback to environment variable if API fails
    const storeId = process.env.DOMINOS_STORE_ID;
    if (storeId) {
      return {
        storeId: storeId,
        storeName: 'Configured Store',
        addressDescription: 'From environment variable',
        phone: '',
        distance: 0,
        isOnline: true,
        isDeliveryStore: true
      };
    }
    return null;
  }
}

function mapToppingsToDominos(toppings: string[]): string[] {
  // Map common topping names to Domino's codes
  const toppingMap: Record<string, string> = {
    'pepperoni': 'P',
    'sausage': 'S',
    'mushrooms': 'M',
    'onions': 'O',
    'green peppers': 'G',
    'black olives': 'R',
    'bacon': 'K',
    'ham': 'H',
    'pineapple': 'N',
    'beef': 'B',
    'jalapeños': 'J',
    'banana peppers': 'Z',
    'extra cheese': 'C'
  };

  return toppings.map(t => toppingMap[t.toLowerCase()] || t);
}

function mapCrustToDominos(crust: string): string {
  const crustMap: Record<string, string> = {
    'handtossed': 'HANDTOSS',
    'thin': 'SCREEN',  // Domino's uses SCREEN for thin crust
    'pan': 'HANDPAN'   // Domino's uses HANDPAN for pan pizza
  };
  return crustMap[crust] || 'HANDTOSS';
}

function mapSizeToDominos(size: string): string {
  const sizeMap: Record<string, string> = {
    'small': '10',
    'medium': '12',
    'large': '14'
  };
  return sizeMap[size] || '12';
}

export async function placePizzaOrder(order: PizzaOrder) {
  const customer = getCustomerDetailsFromOrder(order);

  // If customer details are not configured, return mock response
  if (!customer) {
    const estTotal = 14.99 * order.quantity;
    return {
      vendor: "MockDominos",
      status: "PENDING_CONFIRMATION",
      estimateUSD: estTotal.toFixed(2),
      summary: `Ordering ${order.quantity} ${order.size} ${order.crust} pizza(s) with ${order.toppings.join(", ")}`,
      message: "Missing required customer details. Please provide: name, email, phone, and full address (including city, state, ZIP).",
      debug: {
        hasName: !!order.name,
        hasEmail: !!order.email,
        hasPhone: !!order.phone,
        hasAddress: !!order.address
      }
    };
  }

  try {
    // Automatically find the nearest Domino's store
    const store = await findNearestStore(customer);
    
    if (!store) {
      return {
        vendor: "Dominos",
        status: "ERROR",
        error: "No nearby Domino's store found",
        message: "Could not find an available Domino's store near your address. Please check your address details in the .env file."
      };
    }

    // Route to the appropriate mode handler
    if (order.orderMode === 'full') {
      return await placePizzaOrderFull(order, customer, store);
    } else {
      return await placePizzaOrderSimple(order, customer, store);
    }

  } catch (error: any) {
    return {
      vendor: "Dominos",
      status: "ERROR",
      error: error.message || "Failed to create order",
      message: "There was an error preparing your order. Please check your configuration."
    };
  }
}

// SIMPLE MODE: Prepare order details, user completes on website
async function placePizzaOrderSimple(order: PizzaOrder, customer: DominosCustomer, store: DominosStore) {
  const estTotal = 14.99 * order.quantity;
  const paymentUrl = "https://www.dominos.com";
  
  const orderSummary = `
🍕 YOUR PIZZA ORDER IS READY TO PLACE

📋 ORDER DETAILS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🍕 ${order.quantity} ${order.size} ${order.crust} pizza(s)
🧀 Toppings: ${order.toppings.join(", ")}
💵 Estimated Total: $${estTotal.toFixed(2)}

📍 DELIVERY TO:
${customer.address}
${customer.city}, ${customer.region} ${customer.zip}

🏪 NEAREST DOMINO'S STORE:
${store.storeName} (Store #${store.storeId})
${store.addressDescription}
📞 ${store.phone}
📏 ${store.distance.toFixed(2)} miles away

👤 YOUR INFORMATION:
Name: ${customer.firstName} ${customer.lastName}
Email: ${customer.email}
Phone: ${customer.phone}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⚠️  ORDER NOT YET PLACED

To complete your order:
1. Click the Domino's link above
2. Enter your delivery address on their website
3. Build your order (I've provided the details above)
4. Review and add your payment method
5. Confirm to place the order

You can review everything and decide whether to proceed or cancel on Domino's website.
`.trim();
  
  return {
    vendor: "Dominos",
    status: "READY_FOR_PAYMENT",
    estimateUSD: estTotal.toFixed(2),
    summary: `Order ready: ${order.quantity} ${order.size} ${order.crust} pizza(s) with ${order.toppings.join(", ")}`,
    paymentUrl: paymentUrl,
    message: orderSummary,
    storeInfo: {
      storeId: store.storeId,
      name: store.storeName,
      address: store.addressDescription,
      phone: store.phone,
      distance: `${store.distance.toFixed(2)} miles`
    },
    customerInfo: {
      name: `${customer.firstName} ${customer.lastName}`,
      email: customer.email,
      phone: customer.phone,
      address: `${customer.address}, ${customer.city}, ${customer.region} ${customer.zip}`
    }
  };
}

// FULL MODE: Place complete order with payment using pizzapi
async function placePizzaOrderFull(order: PizzaOrder, customer: DominosCustomer, store: DominosStore) {
  // Note: pizzapi library has compatibility issues with Node.js v22+
  // For now, return an informative error and suggest simple mode
  return {
    vendor: "Dominos",
    status: "ERROR",
    error: "Full order mode temporarily unavailable",
    message: `❌ Sorry, the automatic order placement feature is currently experiencing technical difficulties with the Domino's API.

Would you like to use **simple mode** instead? In simple mode, I'll:
1. ✅ Find the nearest Domino's store
2. ✅ Prepare all your order details
3. ✅ Provide you with a link to complete the order on Domino's website
4. ✅ You can review everything before confirming

This way you still get a streamlined ordering experience with all the details ready!

Just let me know if you'd like to proceed with simple mode instead.`
  };

  /* Disabled due to pizzapi compatibility issues with Node.js v22
  // Validate payment details
  if (!order.cardNumber || !order.cardExpiration || !order.cardCVV || !order.billingZip) {
    return {
      vendor: "Dominos",
      status: "ERROR",
      error: "Missing payment details",
      message: "For full order placement, I need your credit card number, expiration date (MM/YY), CVV, and billing ZIP code."
    };
  }

  try {
    // @ts-ignore
    const { Order, Customer, Item, Payment, NearbyStores } = pizzapi;

    // Create customer address object
    const customerAddress = new Customer({
      firstName: customer.firstName,
      lastName: customer.lastName,
      address: customer.address,
      city: customer.city,
      region: customer.region,
      postalCode: customer.zip,
      email: customer.email,
      phone: customer.phone
    });

    // Create order with customer
    const pizzapiOrder = new Order(customerAddress);
    
    // Set store and service method
    pizzapiOrder.storeID = store.storeId;
    pizzapiOrder.serviceMethod = 'Delivery';

    // Build pizza item code
    const dominosCrust = mapCrustToDominos(order.crust);
    const dominosSize = mapSizeToDominos(order.size);
    const dominosToppings = mapToppingsToDominos(order.toppings);
    
    // Build options object with toppings
    const toppingOptions: Record<string, any> = {};
    for (const topping of dominosToppings) {
      toppingOptions[topping] = { '1/1': '1.0' };
    }
    
    // Create pizza item with proper Domino's product code
    // Format: {size}{crust} (e.g., 14SCREEN for large thin crust)
    const pizzaItem = new Item({
      code: `${dominosSize}${dominosCrust}`,
      qty: order.quantity,
      options: toppingOptions
    });

    pizzapiOrder.addItem(pizzaItem);

    // Validate order before placing (this also calculates prices)
    const validationResult: any = await new Promise((resolve, reject) => {
      pizzapiOrder.validate(function(result: any) {
        if (result.Status === -1) {
          const errorMessages = result.StatusItems?.map((item: any) => item.Code).join(', ') || 'Order validation failed';
          reject(new Error(errorMessages));
        } else {
          resolve(result);
        }
      });
    });

    // Get the actual price from validation result
    const orderTotal = validationResult.Order?.Amounts?.Customer || (14.99 * order.quantity);

    // Parse card expiration
    const [expMonth, expYear] = order.cardExpiration.split('/');

    // Create payment with the calculated amount
    const payment = new Payment({
      amount: orderTotal,
      number: order.cardNumber,
      expiration: `${expMonth}${expYear}`,
      securityCode: order.cardCVV,
      postalCode: order.billingZip,
      tipAmount: 0
    });

    // Initialize payments array if it doesn't exist, then add payment
    if (!pizzapiOrder.payments) {
      pizzapiOrder.payments = [];
    }
    pizzapiOrder.payments.push(payment);

    // Place the order
    const orderResult: any = await new Promise((resolve, reject) => {
      pizzapiOrder.place(function(result: any) {
        if (result.Status === -1) {
          const errorMessages = result.StatusItems?.map((item: any) => item.Code).join(', ') || 'Order placement failed';
          reject(new Error(errorMessages));
        } else {
          resolve(result);
        }
      });
    });

    const successMessage = `
✅ ORDER PLACED SUCCESSFULLY!

📋 ORDER CONFIRMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🍕 ${order.quantity} ${order.size} ${order.crust} pizza(s)
🧀 Toppings: ${order.toppings.join(", ")}
💵 Total Charged: $${orderTotal.toFixed(2)}

📦 ORDER #${orderResult.Order.OrderID}

📍 DELIVERY TO:
${customer.address}
${customer.city}, ${customer.region} ${customer.zip}

🏪 FROM:
${store.storeName} (Store #${store.storeId})
${store.addressDescription}
📞 ${store.phone}

⏱️  ESTIMATED DELIVERY TIME:
${orderResult.Order.EstimatedWaitMinutes || '30-45'} minutes

👤 CUSTOMER:
${customer.firstName} ${customer.lastName}
${customer.email}
${customer.phone}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You can track your order on the Domino's website or app using order #${orderResult.Order.OrderID}.
`.trim();

    return {
      vendor: "Dominos",
      status: "ORDER_PLACED",
      orderId: orderResult.Order.OrderID,
      totalUSD: orderTotal.toFixed(2),
      estimatedDeliveryMinutes: orderResult.Order.EstimatedWaitMinutes || 40,
      trackingUrl: `https://www.dominos.com/en/pages/tracker/#/track/order/${orderResult.Order.OrderID}`,
      message: successMessage,
      orderDetails: {
        items: [`${order.quantity} ${order.size} ${order.crust} pizza(s) with ${order.toppings.join(", ")}`],
        storeId: store.storeId,
        storeName: store.storeName,
        deliveryAddress: `${customer.address}, ${customer.city}, ${customer.region} ${customer.zip}`
      }
    };

  } catch (error: any) {
    return {
      vendor: "Dominos",
      status: "ERROR",
      error: error.message || "Failed to place order",
      message: `❌ Failed to place your order: ${error.message}. Your card was NOT charged. Please try again or use simple mode.`
    };
  }
  */
}

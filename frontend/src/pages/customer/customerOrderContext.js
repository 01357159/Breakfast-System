import { createContext, useContext } from 'react';
export const CustomerOrderContext = createContext(null);
export const useCustomerOrders = () => useContext(CustomerOrderContext);

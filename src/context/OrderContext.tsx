import React, { createContext, useContext, useState } from "react";

export type CartItem = {
  id: string;
  nombre: string;
  precio: number;
  cantidad: number;
  imagen?: string;
};

export type AddressForm = {
  street: string;
  number: string;
  neighborhood: string;
  state: string;
  city: string;
  postalCode: string;
  lat: number;
  lng: number;
};

export interface Order {
  cartItems: CartItem[];
  subtotal: number;
  deliveryDate?: Date;
  timeSlot?: string;
  address?: AddressForm;
  recipient?: string;
  phone?: string;
  references?: string;
}

interface OrderContextType {
  order: Order;
  setOrder: React.Dispatch<React.SetStateAction<Order>>;
}

const OrderContext = createContext<OrderContextType | null>(null);

export const OrderProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [order, setOrder] = useState<Order>({ cartItems: [], subtotal: 0 });
  return (
    <OrderContext.Provider value={{ order, setOrder }}>
      {children}
    </OrderContext.Provider>
  );
};

export const useOrder = (): OrderContextType => {
  const ctx = useContext(OrderContext);
  if (!ctx) throw new Error("useOrder debe usarse dentro de OrderProvider");
  return ctx;
};
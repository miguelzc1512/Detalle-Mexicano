import React, { createContext, useContext, useReducer, ReactNode, useEffect } from "react";

// Tipos del carrito
export interface CartItem {
  id: string;
  nombre: string;
  precio: number;
  cantidad: number;
  imagen?: string;
}

type CartState = {
  items: CartItem[];
};

type CartAction =
  | { type: "ADD_ITEM"; payload: CartItem }
  | { type: "REMOVE_ITEM"; payload: { id: string } }
  | { type: "CLEAR_CART" }
  | { type: "INCREMENT_ITEM"; payload: { id: string } }
  | { type: "DECREMENT_ITEM"; payload: { id: string } }
  | { type: "UPDATE_ITEM_QUANTITY"; payload: { id: string; quantity: number } };

const initialState: CartState = { items: [] };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "ADD_ITEM": {
      const exist = state.items.find((item) => item.id === action.payload.id);
      if (exist) {
        return {
          ...state,
          items: state.items.map((item) =>
            item.id === action.payload.id
              ? { ...item, cantidad: item.cantidad + action.payload.cantidad }
              : item
          ),
        };
      }
      return { ...state, items: [...state.items, action.payload] };
    }
    case "REMOVE_ITEM":
      return {
        ...state,
        items: state.items.filter((item) => item.id !== action.payload.id),
      };
    case "CLEAR_CART":
      return { ...state, items: [] };
    case "INCREMENT_ITEM":
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.payload.id
            ? { ...item, cantidad: item.cantidad + 1 }
            : item
        ),
      };
    case "DECREMENT_ITEM":
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.payload.id && item.cantidad > 1
            ? { ...item, cantidad: item.cantidad - 1 }
            : item
        ),
      };
    case "UPDATE_ITEM_QUANTITY":
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.payload.id
            ? { ...item, cantidad: Math.max(1, action.payload.quantity) }
            : item
        ),
      };
    default:
      return state;
  }
}

const CartContext = createContext<{
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  incrementItem: (id: string) => void;
  decrementItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
}>({
  items: [],
  addItem: () => { },
  removeItem: () => { },
  clearCart: () => { },
  incrementItem: () => { },
  decrementItem: () => { },
  updateQuantity: () => { },
});

function getInitialState(): CartState {
  try {
    const raw = localStorage.getItem("cart");
    if (!raw) return initialState;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return initialState;
    return { items: parsed as CartItem[] };
  } catch {
    return initialState;
  }
}

function emitCartCount(items: CartItem[]) {
  const count = items.reduce((n, i) => n + (i.cantidad || 0), 0);
  // Evento nuevo recomendado
  window.dispatchEvent(
    new CustomEvent("cart:count", { detail: { count } })
  );
  // Compat: si ya tenías listeners antiguos
  window.dispatchEvent(new Event("cartUpdated"));
}

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(cartReducer, undefined as any, getInitialState);

  // Persistir y emitir contador cuando cambie el carrito
  useEffect(() => {
    try {
      localStorage.setItem("cart", JSON.stringify(state.items));
    } catch { }
    emitCartCount(state.items);
  }, [state.items]);

  const addItem = (item: CartItem) => {
    // Meta Pixel: AddToCart
    if (typeof window !== "undefined" && (window as any).fbq) {
      (window as any).fbq('track', 'AddToCart', {
        content_names: [item.nombre],
        content_ids: [item.id],
        value: item.precio,
        currency: 'MXN'
      });
    }
    dispatch({ type: "ADD_ITEM", payload: item });
  };
  const removeItem = (id: string) => dispatch({ type: "REMOVE_ITEM", payload: { id } });
  const clearCart = () => dispatch({ type: "CLEAR_CART" });
  const incrementItem = (id: string) => dispatch({ type: "INCREMENT_ITEM", payload: { id } });
  const decrementItem = (id: string) => dispatch({ type: "DECREMENT_ITEM", payload: { id } });
  const updateQuantity = (id: string, quantity: number) => dispatch({ type: "UPDATE_ITEM_QUANTITY", payload: { id, quantity } });

  return (
    <CartContext.Provider
      value={{
        items: state.items,
        addItem,
        removeItem,
        clearCart,
        incrementItem,
        decrementItem,
        updateQuantity,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);

export default CartContext;
import React, { createContext, useContext, useReducer, ReactNode, useEffect, useState, useRef } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/firebase/firebase";

// Tipos del carrito
export interface CartItem {
  id: string;
  nombre: string;
  precio: number;
  cantidad: number;
  imagen?: string;
  promoPrice?: number;
  isReward?: boolean;
  rewardRuleId?: string;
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
  | { type: "UPDATE_ITEM_QUANTITY"; payload: { id: string; quantity: number } }
  | { type: "SYNC_REWARDS"; payload: { rewardsToAdd: CartItem[]; rewardIdsToRemove: string[] } };

const initialState: CartState = { items: [] };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "SYNC_REWARDS": {
      // Remover los que ya no aplican y de una vez filtrar
      const newItems = state.items.filter(item => !action.payload.rewardIdsToRemove.includes(item.id));
      
      // Asegurarnos que los premios sigan marcados como premios siempre
      for (const reqReward of action.payload.rewardsToAdd) {
        const existIdx = newItems.findIndex((i) => i.id === reqReward.id);
        if (existIdx >= 0) {
           newItems[existIdx] = { ...newItems[existIdx], isReward: true, promoPrice: reqReward.promoPrice, rewardRuleId: reqReward.rewardRuleId };
        } else {
           newItems.push(reqReward);
        }
      }
      return { ...state, items: newItems };
    }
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
  const [condicionantes, setCondicionantes] = useState<any[]>([]);

  // 1. Cargar condicionantes activas en tiempo real
  useEffect(() => {
    const q = query(collection(db, "condicionantes"), where("activa", "==", true));
    const unsub = onSnapshot(q, (snapshot) => {
      const rules = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setCondicionantes(rules);
    }, (error) => {
      console.error("Error suscribiendo a condicionantes:", error);
    });
    return () => unsub();
  }, []);

  // 2. Persistir carrito, emitir contador y evaluar recompensas
  useEffect(() => {
    try {
      localStorage.setItem("cart", JSON.stringify(state.items));
    } catch { }
    emitCartCount(state.items);

    // Evaluar reglas de recompensas (Condicionantes)
    const rewardsToAdd: CartItem[] = [];
    const validRewardIds = new Set<string>();

    if (condicionantes.length > 0) {
      condicionantes.forEach(rule => {
        // ¿El carrito tiene TODOS los productos requeridos por esta regla?
        const reqIds: string[] = rule.productosRequeridos?.map((r: any) => r.id) || [];
        if (reqIds.length === 0 || !rule.productoRegalo) return;

        let timesMet = 0;
        if (reqIds.every((reqId: string) => state.items.some((item) => item.id === reqId && !item.isReward))) {
            const counts = reqIds.map(reqId => {
               const item = state.items.find(i => i.id === reqId && !i.isReward);
               return item ? item.cantidad : 0;
            });
            timesMet = rule.acumulable ? Math.min(...counts) : 1;
        }

        if (timesMet > 0) {
          validRewardIds.add(rule.productoRegalo.id);
          // Verificar si ya lo tenemos y si la cantidad o el precio difiere
          const existing = state.items.find(i => i.id === rule.productoRegalo.id && i.isReward);
          if (!existing || existing.cantidad !== timesMet || existing.promoPrice !== (rule.precioEspecial || 0)) {
             rewardsToAdd.push({
               id: rule.productoRegalo.id,
               nombre: rule.productoRegalo.nombre,
               precio: rule.productoRegalo.precioOriginal || 0,
               promoPrice: rule.precioEspecial || 0,
               cantidad: timesMet,
               imagen: rule.productoRegalo.imagen,
               isReward: true,
               rewardRuleId: rule.id
             });
          }
        }
      });
    }

    // ¿Hay premios actuales que deben ser removidos porque ya no se cumple la condición?
    const currentRewards = state.items.filter(i => i.isReward);
    const rewardIdsToRemove = currentRewards
      .filter(r => !validRewardIds.has(r.id))
      .map(r => r.id);

    if (rewardsToAdd.length > 0 || rewardIdsToRemove.length > 0) {
      dispatch({ type: "SYNC_REWARDS", payload: { rewardsToAdd, rewardIdsToRemove } });
    }

  }, [state.items, condicionantes]);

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
import { useCallback, useState } from 'react';
import { CartContext } from './cartStore';

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [restaurant, setRestaurant] = useState(null);

  const addToCart = useCallback(
    (item, activeRestaurant = null) => {
      if (!item?.available) return;

      setCart((prev) => {
        const isDifferentRestaurant =
          activeRestaurant &&
          restaurant &&
          String(restaurant.id ?? restaurant.restaurant_id) !==
            String(activeRestaurant.id ?? activeRestaurant.restaurant_id);

        const base = isDifferentRestaurant ? [] : prev;
        const existing = base.find((c) => c.id === item.id);
        if (existing) {
          return base.map((c) => (c.id === item.id ? { ...c, qty: c.qty + 1 } : c));
        }
        return [...base, { id: item.id, name: item.name, price: item.price, qty: 1 }];
      });

      if (activeRestaurant) {
        setRestaurant(activeRestaurant);
      }
    },
    [restaurant]
  );

  const removeFromCart = useCallback((id) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.id === id);
      if (!existing) return prev;
      if (existing.qty === 1) {
        return prev.filter((c) => c.id !== id);
      }
      return prev.map((c) => (c.id === id ? { ...c, qty: c.qty - 1 } : c));
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setRestaurant(null);
  }, []);

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + Number(item.price || 0) * item.qty, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        restaurant,
        addToCart,
        removeFromCart,
        clearCart,
        totalItems,
        totalPrice,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

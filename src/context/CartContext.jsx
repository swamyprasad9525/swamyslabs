import React, { createContext, useContext, useState, useEffect } from 'react';
import { getBuyerMaterial } from '../lib/buyerCatalog';

const CartContext = createContext({
    cartItems: [],
    addToCart: () => { },
    removeFromCart: () => { },
    updateQuantity: () => { },
    clearCart: () => { },
    toggleCart: () => { },
    isCartOpen: false,
    setIsCartOpen: () => { },
    cartCount: 0,
    cartTotal: 0
});

export const useCart = () => useContext(CartContext);

function normalizeSelectionItem(item) {
    const stone = getBuyerMaterial(item?.slug);
    const id = String(stone?.id || item?.stoneId || item?.id || '');

    return {
        ...item,
        id,
        stoneId: id,
        slug: item?.slug || stone?.slug || null,
        name: item?.name || stone?.name || 'Selected stone',
        image: item?.image || stone?.images?.[0] || null,
        materialFamily: item?.materialFamily || item?.category || stone?.materialFamily || null,
        finish: item?.selectedFinish || null,
        thickness: item?.requestedThickness || null,
        quantity: Math.max(1, Number(item?.quantity) || 1),
    };
}

export const CartProvider = ({ children }) => {
    // Load initial cart from local storage
    const [cartItems, setCartItems] = useState(() => {
        try {
            const localData = localStorage.getItem('cart');
            const parsed = localData ? JSON.parse(localData) : [];
            return Array.isArray(parsed) ? parsed.map(normalizeSelectionItem) : [];
        } catch (e) {
            console.error("Failed to load cart from local storage", e);
            return [];
        }
    });

    const [isCartOpen, setIsCartOpen] = useState(false);

    // Save to local storage whenever cart changes
    useEffect(() => {
        localStorage.setItem('cart', JSON.stringify(cartItems));
    }, [cartItems]);

    const addToCart = (product) => {
        const normalizedProduct = normalizeSelectionItem(product);
        const quantityToAdd = normalizedProduct.quantity;
        setCartItems(prevItems => {
            const existingItem = prevItems.find(item => item.id === normalizedProduct.id);
            if (existingItem) {
                return prevItems.map(item =>
                    item.id === normalizedProduct.id
                        ? { ...item, quantity: item.quantity + quantityToAdd }
                        : item
                );
            }
            return [...prevItems, normalizedProduct];
        });
        setIsCartOpen(true); // Open cart when item is added
    };

    const removeFromCart = (productId) => {
        setCartItems(prevItems => prevItems.filter(item => item.id !== productId));
    };

    const updateQuantity = (productId, newQuantity) => {
        if (newQuantity < 1) {
            removeFromCart(productId);
            return;
        }
        setCartItems(prevItems =>
            prevItems.map(item =>
                item.id === productId
                    ? { ...item, quantity: newQuantity }
                    : item
            )
        );
    };

    const clearCart = () => {
        setCartItems([]);
    };

    const toggleCart = () => setIsCartOpen(prev => !prev);

    const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

    // Multi-format price handling
    const cartTotal = cartItems.reduce((acc, item) => {
        let price = 0;
        if (typeof item.price === 'number') {
            price = item.price;
        } else if (typeof item.price === 'string') {
            price = parseFloat(item.price.replace(/[^0-9.]/g, '')) || 0;
        }
        return acc + (price * item.quantity);
    }, 0);

    return (
        <CartContext.Provider value={{
            cartItems,
            isCartOpen,
            addToCart,
            removeFromCart,
            updateQuantity,
            clearCart,
            toggleCart,
            setIsCartOpen,
            cartCount,
            cartTotal
        }}>
            {children}
        </CartContext.Provider>
    );
};

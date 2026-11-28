import React, { useContext, useState } from "react";
import { CartContext } from "../context/ShoppingCartProvider";
import { ThemeContext } from "../context/ThemeContext";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import { useAuth } from "../context/authContext";
import "./ShoppingCart.css";
import PickUpTime from "../PickUpTime/PickUpTime";
import { ToastContainer, toast } from "react-toastify";
import { sendOrderConfirmation } from "../../services/email";

// Ej: "Sábado 28 de noviembre a las 16:08 hs"
const formatPickupTime = (date) => {
  const weekday = date.toLocaleDateString("es-AR", { weekday: "long" });
  const dayMonth = date.toLocaleDateString("es-AR", {
    day: "numeric",
    month: "long",
  });
  const time = date.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const text = `${weekday} ${dayMonth} a las ${time} hs`;
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const ShoppingCart = () => {
  const { isDarkMode } = useContext(ThemeContext);
  const { user } = useAuth();
  const [pickupTime, setPickupTime] = useState(null);
  const [cart, setCart] = useContext(CartContext);

  const quantity = cart.reduce((acum, current) => {
    return acum + current.quantity;
  }, 0);

  const totalPrice = cart.reduce((acum, current) => {
    return acum + current.quantity * current.price;
  }, 0);

  const handleCheckout = async () => {
    if (quantity === 0) {
      return toast.error("No items to buy");
    }
    if (!user || !user.email) {
      return toast.error("No user email found");
    }
    const userPurchasesRef = doc(db, "purchases", user.email);
    const userPurchasesDoc = await getDoc(userPurchasesRef);

    if (!userPurchasesDoc.exists()) {
      // Si el documento padre para el usuario no existe, créalo
      await setDoc(userPurchasesRef, {});
    }

    // Identificador común a todos los productos de este pedido (se genera localmente, no escribe nada)
    const orderId = doc(collection(db, "purchases")).id;

    cart.forEach((element) => {
      addDoc(collection(userPurchasesRef, "userPurchases"), {
        orderId,
        createdAt: serverTimestamp(),
        name: element.name,
        price: element.price,
        quantity: element.quantity,
        time: pickupTime.toString(),
      });
      addDoc(collection(db, "purchases", "adminRecord", "usersPurchases"), {
        orderId,
        createdAt: serverTimestamp(),
        user: user.email,
        name: element.name,
        price: element.price,
        quantity: element.quantity,
        time: pickupTime.toString(),
      });
    });
    // Send confirmation email
    try {
      const orderSummary = cart
        .map(
          (p) => `- ${p.name} x ${p.quantity} (${p.price} c/u)`
        )
        .join("\n");
      const pickupTimeText = pickupTime
        ? formatPickupTime(pickupTime)
        : "No especificado";
      const res = await sendOrderConfirmation({
        toEmail: user.email,
        orderSummary,
        pickupTimeText,
        totalPrice,
      });
      if (res && res.status === "skipped") {
        toast.warn("Order placed. Email is not configured in this environment.");
      } else {
        toast.success("Order received! We sent you an email with instructions.");
      }
    } catch (err) {
      toast.error("We couldn't send the confirmation email. Please try again later.");
    }
    toast.info("Thank you for your purchase!");
    setCart([]);
  };

  return (
    <div className={isDarkMode ? "cartContainerDark" : "cartContainerLight"}>
      <h5>Products in cart : {quantity}</h5>
      <button className="btn-checkout" onClick={handleCheckout}>
        Checkout
      </button>
      <div className={"showCard"}>
        {quantity === 0 && (
          <div className="noShowCard">
            <p>Opps! There are no products in the cart.</p>
          </div>
        )}

        {quantity >= 1 && (
          <div className={isDarkMode ? "showCheckDark" : "showCheckLight"}>
            <div>
              {cart.map((product) => (
                <p key={product.id}>
                  <b>{product.name}</b>
                  <br></br>
                  selected amount: {product.quantity}
                  <br></br>
                  price per unit: ${product.price}
                </p>
              ))}
            </div>
            <div className="total">total : ${totalPrice}</div>
            <PickUpTime setPickupTime={setPickupTime} />
          </div>
        )}
      </div>
      <ToastContainer
        position="top-center"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="colored"
      />
    </div>
  );
};

export default ShoppingCart;

import { collection, getDocs } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import { db } from "../firebaseConfig";
import { useAuth } from "../context/authContext";
import PHCard from "./PHCard";
import "./PurchaseHistory.css";
import Loader from "../Loading/Loader";

const MONTHS = {
  Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06",
  Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12",
};

// Convierte el texto guardado en `time` (ej. "Sat Nov 28 2026 14:31:53 GMT-0300 (...)")
// a milisegundos, sin depender de cómo cada navegador interpreta Date.parse.
const parseTimeString = (time) => {
  const match =
    typeof time === "string" &&
    time.match(/(\w{3}) (\d{2}) (\d{4}) (\d{2}):(\d{2}):(\d{2}) GMT([+-]\d{2})(\d{2})/);
  if (match && MONTHS[match[1]]) {
    const [, mon, day, year, hh, mm, ss, tzH, tzM] = match;
    return Date.parse(`${year}-${MONTHS[mon]}-${day}T${hh}:${mm}:${ss}${tzH}:${tzM}`);
  }
  const fallback = Date.parse(time);
  return Number.isNaN(fallback) ? 0 : fallback;
};

const getOrderDate = (record) => {
  if (record.createdAt && typeof record.createdAt.toMillis === "function") {
    return record.createdAt.toMillis();
  }
  return parseTimeString(record.time);
};

function PurchaseHistory() {
  const { user, role } = useAuth();
  const historyRef = collection(db, "purchases", user.email, "userPurchases");
  const [historyUser, setHistoryUser] = useState([]);
  const [loading, setLoading] = useState(true);

  const getHistoryUser = async () => {
    if (role !== "admin") {
      const storedRecord = await getDocs(historyRef);
      setHistoryUser(
        storedRecord.docs.map((doc) => ({ ...doc.data(), id: doc.id }))
      );
      setLoading(false);
    } else {
      const adminRef = collection(
        db,
        "purchases",
        "adminRecord",
        "usersPurchases"
      );
      const storedRecord = await getDocs(adminRef);
      setHistoryUser(
        storedRecord.docs.map((doc) => ({ ...doc.data(), id: doc.id }))
      );
      setLoading(false);
    }
  };

  useEffect(() => {
    getHistoryUser();
  }, []);

  // Agrupa los productos en pedidos y los ordena del más nuevo al más viejo.
  // Pedidos nuevos: se agrupan por orderId y se ordenan por createdAt.
  // Pedidos viejos (sin esos campos): se agrupan por usuario + time y se ordenan por la fecha de `time`.
  const groupOrders = () => {
    const groupedData = {};
    historyUser.forEach((record) => {
      const key = record.orderId || `${record.user || ""}|${record.time}`;
      if (groupedData[key]) {
        groupedData[key].push(record);
      } else {
        groupedData[key] = [record];
      }
    });
    const orders = Object.values(groupedData).sort(
      (a, b) => getOrderDate(a[0]) - getOrderDate(b[0])
    );
    // Numeramos en orden cronológico (Purchase 1 = el primer pedido) y mostramos el más nuevo primero
    return orders
      .map((records, index) => ({ number: index + 1, records }))
      .reverse();
  };


  return (
    <div>
      {loading ? (
        <Loader />
      ) : historyUser.length === 0 ? (
        <>
          <h3 className="purchaseHistory">Purchase History</h3>
          <p className="textNoPurchase">No purchase history available.</p>
        </>
      ) : (
        <>
          <h3 className="purchaseHistory">Purchase History</h3>
          <div className="purchaseGroups">
            {groupOrders().map(({ number, records }) => (
              <div key={number} className="groupContainer">
                <h4 id="titleP">Purchase {number}</h4>
                {records.map((record) => (
                  <PHCard
                    key={record.id}
                    name={record.name}
                    price={record.price}
                    quantity={record.quantity}
                    time={record.time}
                    userB={record.user}
                  />
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default PurchaseHistory;

import React, { useContext, useState, useEffect, useMemo } from "react";
import ProductsCard from "./ProductsCard";
import { Link, useSearchParams } from "react-router-dom";
import { CartContext } from "../context/ShoppingCartProvider";
import { useAuth } from "../context/authContext";
import { db } from "../firebaseConfig";
import CrudForm from "../Crud/CrudForm";
import "./ProductsBody.css";
import { ThemeContext } from "../context/ThemeContext";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  deleteDoc,
  getDoc,
} from "firebase/firestore";
import { ToastContainer, toast } from "react-toastify";
import Loader from "../Loading/Loader";

// Normaliza la categoría para que "Coffee", "coffee" y "Coffee " sean la misma
const normalizeType = (type) => (type || "").trim().toLowerCase();

const ProductsBody = () => {
  const { user, role } = useAuth();
  const [cart, setCart, addTime, setAddTime] = useContext(CartContext);
  const productsRef = collection(db, "products");
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [dataToEdit, setDataToEdit] = useState(null);
  const { isDarkMode } = useContext(ThemeContext);
  const [searchParams, setSearchParams] = useSearchParams();

  const getProducts = async () => {
    const storedProducts = await getDocs(productsRef);
    setProducts(
      storedProducts.docs.map((doc) => ({ ...doc.data(), id: doc.id }))
    );
    setLoading(false);
  };

  useEffect(() => {
    getProducts();
  }, []);

  // Categorías armadas a partir de los productos cargados, con su cantidad
  const categories = useMemo(() => {
    const byKey = new Map();
    products.forEach((product) => {
      const key = normalizeType(product.type);
      if (!key) return;
      if (!byKey.has(key)) {
        byKey.set(key, { key, label: product.type.trim(), count: 0 });
      }
      byKey.get(key).count += 1;
    });
    return [...byKey.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [products]);

  // La categoría elegida vive en la URL (?category=food); si no existe, se muestran todos
  const requestedCategory = normalizeType(searchParams.get("category"));
  const selectedCategory = categories.some((c) => c.key === requestedCategory)
    ? requestedCategory
    : "";

  const visibleProducts = selectedCategory
    ? products.filter((p) => normalizeType(p.type) === selectedCategory)
    : products;

  const selectCategory = (key) => {
    const next = new URLSearchParams(searchParams);
    if (key) {
      next.set("category", key);
    } else {
      next.delete("category");
    }
    setSearchParams(next);
  };

  //retorna la suma del acumulador + la cantidad de cada prodcuto
  // current.quantity es para acceder a la cantidad de cada producto
  const quantity = cart.reduce((acum, current) => {
    return acum + current.quantity;
  }, 0);

  const createData = async (data) => {
    await addDoc(productsRef, {
      name: data.name,
      price: data.price,
      type: data.type,
      imgUrl: data.imgUrl,
    });
    toast.success("Item Created!");
    getProducts();
  };

  const updateData = async (data) => {
    const prodDoc = doc(db, "products", data.id);
    const updatedProduct = {
      name: data.name,
      price: data.price,
      type: data.type,
      imgUrl: data.imgUrl,
    };

    await updateDoc(prodDoc, updatedProduct);
    toast.success("Item Updated!");
    getProducts();
  };

  const confirmUnlistItem = (id, name) => {
    const confirmation = window.confirm(
      `Are you sure you want to delete "${name}"?`
    );

    if (confirmation) {
      unlistItem(id);
    }
  };

  const unlistItem = async (id) => {
    const prodDoc = doc(db, "products", id);
    await deleteDoc(prodDoc);
    toast.success("Item Removed!");
    getProducts();
  };

  const addtimeHandler = (e) => {
    setAddTime(e.target.value);
    console.log(role);
  };

  return (
    <div className={isDarkMode ? "dark" : "light"}>
      {user && role === "admin" ? (
        <div>
          <div className="setdelay">
            <p>Order Delay: </p>
            <input type="number" value={addTime} onChange={addtimeHandler} />
          </div>
          <CrudForm
            createData={createData}
            updateData={updateData}
            dataToEdit={dataToEdit}
            setDataToEdit={setDataToEdit}
            updatedProducts={products}
          />
        </div>
      ) : (
        <div></div>
      )}

      <div className="productsToolbar">
        {!loading && categories.length > 0 && (
          <div className="categoryFilters" role="group" aria-label="Filter by category">
            <button
              type="button"
              className={`categoryChip ${selectedCategory === "" ? "active" : ""}`}
              aria-pressed={selectedCategory === ""}
              onClick={() => selectCategory("")}
            >
              All <span className="categoryCount">({products.length})</span>
            </button>
            {categories.map((category) => (
              <button
                key={category.key}
                type="button"
                className={`categoryChip ${
                  selectedCategory === category.key ? "active" : ""
                }`}
                aria-pressed={selectedCategory === category.key}
                onClick={() => selectCategory(category.key)}
              >
                {category.label}{" "}
                <span className="categoryCount">({category.count})</span>
              </button>
            ))}
          </div>
        )}
        <div className="cartItems">
          <Link to={"/cart"} className="linkCart">
            Cart items : <span className="cartCount">{quantity}</span>
          </Link>
        </div>
      </div>
      {loading ? (
        <Loader />
      ) : visibleProducts.length === 0 ? (
        <p className="noProducts">No products available.</p>
      ) : (
        <div className="productsList">
          {visibleProducts.map((product) => {
            return (
              <ProductsCard
                key={product.id}
                {...product}
                product={product}
                setDataToEdit={setDataToEdit}
                unlistItem={confirmUnlistItem}
              />
            );
          })}
        </div>
      )}
      <ToastContainer
        position="top-right"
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

export default ProductsBody;

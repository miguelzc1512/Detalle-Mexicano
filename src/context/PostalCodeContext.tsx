import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  ChangeEvent,
} from "react";

// 1️⃣ Context definition
type PostalContext = {
  postalCode: string | null;
  requestAction: (action: () => void) => void;
};

const PostalCodeContext = createContext<PostalContext>({
  postalCode: null,
  requestAction: () => {},
});

export const usePostal = () => useContext(PostalCodeContext);

// 2️⃣ Modal component
const PostalCodeModal: React.FC<{
  onConfirm: (code: string) => void;
}> = ({ onConfirm }) => {
  const [code, setCode] = useState("");
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
      <div className="bg-white rounded-xl p-6 w-80">
        <h2 className="text-lg font-bold mb-4">
          Ingresa tu código postal
        </h2>
        <input
          type="text"
          value={code}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            setCode(e.target.value)
          }
          className="w-full border rounded p-2 mb-4"
          placeholder="Código postal"
        />
        <button
          disabled={!code.trim()}
          onClick={() => onConfirm(code.trim())}
          className="w-full bg-emerald-600 text-white py-2 rounded disabled:opacity-50"
        >
          Confirmar
        </button>
      </div>
    </div>
  );
};

// 3️⃣ Provider
export const PostalCodeProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [postalCode, setPostalCode] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<() => void>(() => () => {});

  const requestAction = (action: () => void) => {
    if (!postalCode) {
      setPendingAction(() => action);
      setShowModal(true);
    } else {
      action();
    }
  };

  const handleConfirm = (code: string) => {
    setPostalCode(code);
    setShowModal(false);
    // once we have code, run the originally requested action:
    pendingAction();
  };

  return (
    <PostalCodeContext.Provider value={{ postalCode, requestAction }}>
      {showModal && <PostalCodeModal onConfirm={handleConfirm} />}
      {children}
    </PostalCodeContext.Provider>
  );
};
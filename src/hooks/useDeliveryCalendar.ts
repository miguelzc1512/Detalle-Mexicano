import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/firebase/firebase";

export function useDeliveryCalendar() {
  const [loading, setLoading] = useState(true);
  const [disabledDates, setDisabledDates] = useState<string[]>([]);
  const [disabledWeekdays, setDisabledWeekdays] = useState<number[]>([]);

  useEffect(() => {
    const ref = doc(db, "delivery_config", "calendar");

    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setDisabledDates(Array.isArray(data.disabledDates) ? data.disabledDates : []);
          setDisabledWeekdays(
            Array.isArray(data.disabledWeekdays) ? data.disabledWeekdays : []
          );
        } else {
          setDisabledDates([]);
          setDisabledWeekdays([]);
        }
        setLoading(false);
      },
      (err) => {
        console.error("Error leyendo calendario:", err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  return {
    loading,
    disabledDates,
    disabledWeekdays,
  };
}

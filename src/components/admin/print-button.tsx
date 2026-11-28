"use client";
export function PrintButton() {
  return <button onClick={() => window.print()} className="btn btn-green">Print</button>;
}

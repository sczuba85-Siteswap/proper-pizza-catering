"use client";
export function PrintButton() {
  return <button className="btn btn-green" onClick={() => window.print()}>Print</button>;
}

/**
 * amountToWords converts a numeric amount to the Indian numbering system words.
 * E.g., 30681272 -> "Rupees Three Crore Six Lakh Eighty One Thousand Two Hundred Seventy Two Only"
 */
export function amountToWords(amount: number): string {
  if (amount === 0) return "Rupees Zero Only";
  
  if (amount < 0) {
    return "Negative " + amountToWords(Math.abs(amount));
  }

  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
  ];

  const inWords = (num: number): string => {
    if (num < 20) return a[num];
    if (num < 100) return b[Math.floor(num / 10)] + (num % 10 !== 0 ? ' ' + a[num % 10] : '');
    if (num < 1000) return a[Math.floor(num / 100)] + ' Hundred' + (num % 100 !== 0 ? ' ' + inWords(num % 100) : '');
    return '';
  };

  const currentAmount = Math.floor(amount);
  const paise = Math.round((amount - currentAmount) * 100);
  
  let words = '';
  
  const crore = Math.floor(currentAmount / 10000000);
  const lakh  = Math.floor((currentAmount % 10000000) / 100000);
  const thousand = Math.floor((currentAmount % 100000) / 1000);
  const hundreds = currentAmount % 1000;

  if (crore > 0) words += inWords(crore) + ' Crore ';
  if (lakh > 0) words += inWords(lakh) + ' Lakh ';
  if (thousand > 0) words += inWords(thousand) + ' Thousand ';
  if (hundreds > 0) words += inWords(hundreds);
  
  let finalString = `Rupees ${words.trim()}`;
  
  if (paise > 0) {
    finalString += ` and ${inWords(paise)} Paise`;
  }
  
  return finalString + " Only";
}

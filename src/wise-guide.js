// How a guest abroad pays a bank transfer with Wise, for the transfer page
// and the order email. Wise sends rupiah to the Indonesian account as a
// local transfer, so it costs less than a bank's international transfer and
// the whole amount arrives. For rupiah to a bank account Wise asks only the
// account name, bank and account number, and checks the name against the
// account holder. amount is the total already written as rupiah.
export const wiseGuide = {
  id: {
    title: "Dari luar negeri? Transfer lewat Wise",
    text: "Lebih murah dari transfer bank internasional, dan jumlahnya sampai utuh di rekening kami, biasanya dalam satu hari kerja.",
    steps: (amount) => [
      "Buka Wise, pilih kirim uang ke Indonesia dalam rupiah (IDR).",
      `Isi jumlah yang diterima penerima tepat ${amount}, supaya biaya Wise tidak memotong pembayaranmu.`,
      "Pilih penerima rekening bank, lalu isi atas nama, bank, dan nomor rekening persis seperti di atas. Wise mencocokkan namanya dengan pemilik rekening.",
      "Kirim bukti transfer dari Wise lewat WhatsApp. Tanggalmu kami konfirmasi begitu uangnya masuk.",
    ],
    open: "Buka Wise",
  },
  en: {
    title: "Paying from abroad? Use Wise",
    text: "It costs less than an international bank transfer, and the full amount reaches our account, usually within one working day.",
    steps: (amount) => [
      "Open Wise and send money to Indonesia in Indonesian rupiah (IDR).",
      `Set the amount the recipient gets to exactly ${amount}, so no Wise fee comes out of your payment.`,
      "Choose a bank account recipient and enter the account name, bank and account number exactly as shown above. Wise checks the name against the account holder.",
      "Send the Wise receipt on WhatsApp. We confirm your date as soon as the money arrives.",
    ],
    open: "Open Wise",
  },
};

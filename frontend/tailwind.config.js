export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#19221f",
        paper: "#f7f3ea",
        linen: "#ebe1cf",
        moss: "#395241",
        brass: "#b88746",
        seal: "#8f2d36"
      },
      fontFamily: {
        display: ["Georgia", "serif"],
        body: ["ui-sans-serif", "system-ui", "sans-serif"]
      }
    }
  },
  plugins: []
};

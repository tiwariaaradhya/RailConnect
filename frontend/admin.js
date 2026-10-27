
const totalTrains = document.getElementById("totalTrains");
const totalCustomers = document.getElementById("totalCustomers");
const totalBookings = document.getElementById("totalBookings");

const adminBookings = document.getElementById("adminBookings");

// Temporary frontend demo data
totalTrains.textContent = "5";
totalCustomers.textContent = "4";
totalBookings.textContent = "14";

const sampleBookings = [
    {
        bookingId: 1001,
        customerId: 1,
        trainId: 101,
        journeyDate: "2026-10-29",
        status: "Confirmed"
    },
    {
        bookingId: 1002,
        customerId: 2,
        trainId: 102,
        journeyDate: "2026-10-30",
        status: "Confirmed"
    },
    {
        bookingId: 1003,
        customerId: 3,
        trainId: 103,
        journeyDate: "2026-10-31",
        status: "Cancelled"
    }
];

adminBookings.innerHTML = "";

sampleBookings.forEach(booking => {

    const row = document.createElement("tr");

    const values = [
        booking.bookingId,
        booking.customerId,
        booking.trainId,
        booking.journeyDate,
        booking.status
    ];

    values.forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
    });

    adminBookings.appendChild(row);
});

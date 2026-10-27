
const API_URL = "http://127.0.0.1:8000";

// Homepage train search
const searchForm = document.getElementById("searchForm");
const searchResults = document.getElementById("searchResults");

if (searchForm && searchResults) {

    // Prevent past journey dates
    const journeyDate = document.getElementById("journeyDate");

    if (journeyDate) {
        const today = new Date();
        const localDate = new Date(
            today.getTime() - today.getTimezoneOffset() * 60000
        ).toISOString().split("T")[0];

        journeyDate.min = localDate;
    }

    searchForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const source = document.getElementById("source").value.trim();
        const destination = document.getElementById("destination").value.trim();
        const date = document.getElementById("journeyDate").value;

        if (source.toLowerCase() === destination.toLowerCase()) {
            searchResults.textContent =
                "Source and destination cannot be the same.";
            return;
        }

        searchResults.textContent = "Searching available trains...";

        try {

            const params = new URLSearchParams({
                source: source,
                destination: destination,
                journey_date: date
            });

            const response = await fetch(
                `${API_URL}/search-trains?${params.toString()}`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "Unable to search trains.");
            }

            // Support either an array or an object containing trains
            const trains = Array.isArray(data)
                ? data
                : (data.trains || data.results || []);

            displayTrains(trains);

        } catch (error) {

            console.error("Train search error:", error);

            searchResults.textContent =
                "Unable to connect to server. Please check your backend.";
        }

    });
}


// Display train search results
function displayTrains(trains) {

    searchResults.replaceChildren();

    if (!trains.length) {
        searchResults.textContent =
            "No trains found for this route and date.";
        return;
    }

    const heading = document.createElement("h3");
    heading.textContent = "Available Trains";
    heading.style.color = "#F4D03F";

    searchResults.appendChild(heading);

    trains.forEach(function (train) {

        const card = document.createElement("div");
        card.className = "feature-card";

        const name = document.createElement("h3");
        name.textContent = train.train_name || "Train";

        const trainId = document.createElement("p");
        trainId.textContent = `Train ID: ${train.train_id}`;

        const route = document.createElement("p");
        route.textContent =
            `${train.source} → ${train.destination}`;

        const seats = document.createElement("p");
        seats.textContent =
            `Available Seats: ${train.available_seats ?? "Check availability"}`;

        card.append(name, trainId, route, seats);

        searchResults.appendChild(card);
    });
}

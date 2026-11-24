const showFormBtn = document.getElementById("showFormBtn");
const applicationForm = document.getElementById("applicationForm");
const saveBtn = document.getElementById("saveBtn");
const cancelBtn = document.getElementById("cancelBtn");

const companyInput = document.getElementById("company");
const roleInput = document.getElementById("role");
const jobLinkInput = document.getElementById("jobLink");
const deadlineInput = document.getElementById("deadline");
const statusInput = document.getElementById("status");

const applicationsList = document.getElementById("applicationsList");


// Open form
showFormBtn.addEventListener("click", () => {
    applicationForm.classList.remove("hidden");
});


// Close form
cancelBtn.addEventListener("click", () => {
    applicationForm.classList.add("hidden");
    clearForm();
});


// Save application
saveBtn.addEventListener("click", async () => {

    const company = companyInput.value.trim();
    const role = roleInput.value.trim();
    const jobLink = jobLinkInput.value.trim();
    const deadline = deadlineInput.value;
    const status = statusInput.value;

    if (!company || !role) {
        alert("Please enter company name and job role.");
        return;
    }

    const newApplication = {
        id: Date.now(),
        company,
        role,
        jobLink,
        deadline,
        status,
        createdAt: new Date().toISOString()
    };

    const result = await chrome.storage.local.get("applications");

    const applications = result.applications || [];

    applications.unshift(newApplication);

    await chrome.storage.local.set({
        applications: applications
    });

    clearForm();

    applicationForm.classList.add("hidden");

    renderApplications();

});


// Clear form
function clearForm() {
    companyInput.value = "";
    roleInput.value = "";
    jobLinkInput.value = "";
    deadlineInput.value = "";
    statusInput.value = "Saved";
}


// Escape user input before inserting it into HTML
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}


// Display applications
async function renderApplications() {

    const result = await chrome.storage.local.get("applications");

    const applications = result.applications || [];

    applicationsList.innerHTML = "";

    if (applications.length === 0) {
        applicationsList.innerHTML = `
            <p class="empty-state">
                No applications yet. Start tracking!
            </p>
        `;
    }

    applications.forEach(application => {

        const card = document.createElement("div");

        card.className = "application-card";

        const company = escapeHTML(application.company);
        const role = escapeHTML(application.role);
        const status = escapeHTML(application.status);

        card.innerHTML = `
            <h3>${company}</h3>
            <p>${role}</p>
            <span class="status">${status}</span>

            ${
                application.deadline
                ? `<p>Deadline: ${escapeHTML(application.deadline)}</p>`
                : ""
            }

            ${
                application.jobLink
                ? `<p><a href="${escapeHTML(application.jobLink)}"
                    target="_blank">View job</a></p>`
                : ""
            }

            <button class="edit-btn" data-id="${application.id}">
                Edit
            </button>

            <button class="delete-btn" data-id="${application.id}">
                Delete
            </button>
        `;

        applicationsList.appendChild(card);

    });


    // Delete application
    document.querySelectorAll(".delete-btn").forEach(button => {

        button.addEventListener("click", async () => {

            const id = Number(button.dataset.id);

            const result = await chrome.storage.local.get("applications");

            const updatedApplications =
                (result.applications || []).filter(app => app.id !== id);

            await chrome.storage.local.set({
                applications: updatedApplications
            });

            renderApplications();

        });

    });


    // Edit application - currently retrieves application details
    document.querySelectorAll(".edit-btn").forEach(button => {

        button.addEventListener("click", async () => {

            const id = Number(button.dataset.id);

            const result = await chrome.storage.local.get("applications");

            const application = (result.applications || [])
                .find(app => app.id === id);

            console.log("Application selected for editing:", application);

        });

    });


    updateStats(applications);

}


// Update dashboard numbers
function updateStats(applications) {

    document.getElementById("totalCount").textContent =
        applications.length;

    document.getElementById("appliedCount").textContent =
        applications.filter(app => app.status === "Applied").length;

    document.getElementById("interviewCount").textContent =
        applications.filter(app => app.status === "Interview").length;

}


// Load saved data when popup opens
renderApplications();
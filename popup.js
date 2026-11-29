
 // ================================
 // ApplyTrack - popup.js
 // ================================

 // DOM Elements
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

 const totalCount = document.getElementById("totalCount");
 const appliedCount = document.getElementById("appliedCount");
 const interviewCount = document.getElementById("interviewCount");

 // Currently editing application
 let editingApplicationId = null;
 let isSaving = false;


 // ================================
 // Helper: Get Applications
 // ================================

 async function getApplications() {
     const result = await chrome.storage.local.get("applications");
     return result.applications || [];
 }


 // ================================
 // Helper: Save Applications
 // ================================

 async function saveApplications(applications) {
     await chrome.storage.local.set({ applications });
 }


 // ================================
 // Helper: Clear Form
 // ================================

 function clearForm() {
     companyInput.value = "";
     roleInput.value = "";
     jobLinkInput.value = "";
     deadlineInput.value = "";
     statusInput.value = "Saved";
 }


 // ================================
 // Helper: Show Form
 // ================================

 function showForm() {
     applicationForm.classList.remove("hidden");
     applicationForm.style.display = "block";
 }


 // ================================
 // Helper: Hide Form
 // ================================

 function hideForm() {
     applicationForm.classList.add("hidden");
     applicationForm.style.display = "none";
 }


 // ================================
 // Helper: Reset Editing Mode
 // ================================

 function resetEditingMode() {
     editingApplicationId = null;
     saveBtn.textContent = "Save Application";
 }


 // ================================
 // Add Application Button
 // ================================

 showFormBtn.addEventListener("click", () => {
     clearForm();
     resetEditingMode();
     showForm();
 });


 // ================================
 // Cancel Button
 // ================================

 cancelBtn.addEventListener("click", () => {
     clearForm();
     resetEditingMode();
     hideForm();
 });


 // ================================
 // Save / Update Application
 // ================================

 saveBtn.addEventListener("click", async (event) => {
     event.preventDefault();

     // Prevent multiple rapid clicks
     if (isSaving) return;

     const company = companyInput.value.trim();
     const role = roleInput.value.trim();
     const jobLink = jobLinkInput.value.trim();
     const deadline = deadlineInput.value;
     const status = statusInput.value;

     // Validate
     if (!company || !role) {
         alert("Please enter company name and job role.");
         return;
     }

     isSaving = true;
     saveBtn.disabled = true;

     try {
         let applications = await getApplications();

         // ==========================
         // UPDATE EXISTING APPLICATION
         // ==========================

         if (editingApplicationId !== null) {
             const index = applications.findIndex(
                 application =>
                     String(application.id) === String(editingApplicationId)
             );

             if (index === -1) {
                 alert("Application not found. Please try again.");
                 return;
             }

             applications[index] = {
                 ...applications[index],
                 company,
                 role,
                 jobLink,
                 deadline,
                 status,
                 updatedAt: new Date().toISOString()
             };
         }

         // ==========================
         // ADD NEW APPLICATION
         // ==========================

         else {
             // Prevent adding the exact same application again
             const duplicate = applications.some(application =>
                 application.company.trim().toLowerCase() === company.toLowerCase() &&
                 application.role.trim().toLowerCase() === role.toLowerCase() &&
                 (application.jobLink || "").trim().toLowerCase() === jobLink.toLowerCase() &&
                 (application.deadline || "") === deadline
             );

             if (duplicate) {
                 alert("This application already exists!");
                 return;
             }

             const newApplication = {
                 id: Date.now(),
                 company,
                 role,
                 jobLink,
                 deadline,
                 status
            };

             applications.push(newApplication);
         }

         // Save to Chrome Storage
         await saveApplications(applications);

         // Reset form
         clearForm();
         resetEditingMode();
         hideForm();

         // Refresh UI
         await renderApplications();

     } catch (error) {
         console.error("Error saving application:", error);
         alert("Something went wrong while saving.");
     } finally {
         isSaving = false;
         saveBtn.disabled = false;
     }
 });


 // ================================
 // Applications List Click Handler
 // (Edit + Delete)
 // ================================

 applicationsList.addEventListener("click", async (event) => {
     const button = event.target.closest("button");

     if (!button) return;

     const id = button.dataset.id;

     if (!id) return;


     // ==========================
     // DELETE APPLICATION
     // ==========================

     if (button.classList.contains("delete-btn")) {
         try {
             let applications = await getApplications();

             applications = applications.filter(
                 application => String(application.id) !== String(id)
             );

             await saveApplications(applications);

             // If deleting the currently edited application
             if (String(editingApplicationId) === String(id)) {
                 clearForm();
                 resetEditingMode();
                 hideForm();
             }

             await renderApplications();

         } catch (error) {
             console.error("Delete error:", error);
             alert("Could not delete application.");
         }
     }


     // ==========================
     // EDIT APPLICATION
     // ==========================

     if (button.classList.contains("edit-btn")) {
         try {
             const applications = await getApplications();

             const application = applications.find(
                 app => String(app.id) === String(id)
             );

             if (!application) {
                 alert("Application not found!");
                 return;
             }

             editingApplicationId = application.id;

             // Fill form
             companyInput.value = application.company || "";
             roleInput.value = application.role || "";
             jobLinkInput.value = application.jobLink || "";
             deadlineInput.value = application.deadline || "";
             statusInput.value = application.status || "Saved";

             // Show form
             showForm();

             // Change button text
             saveBtn.textContent = "Update Application";

         } catch (error) {
             console.error("Edit error:", error);
             alert("Could not open application for editing.");
         }
     }
 });


 // ================================
 // Remove Exact Duplicate Records
 // ================================

 function removeDuplicates(applications) {
     const seenIds = new Set();
     const seenApplications = new Set();

     return applications.filter(application => {
         // Duplicate ID check
         const id = String(application.id);

         if (seenIds.has(id)) {
             return false;
         }

         seenIds.add(id);

         // Duplicate application check
         const fingerprint = [
             (application.company || "").trim().toLowerCase(),
             (application.role || "").trim().toLowerCase(),
             (application.jobLink || "").trim().toLowerCase(),
             application.deadline || ""
         ].join("|");

         if (seenApplications.has(fingerprint)) {
             return false;
         }

         seenApplications.add(fingerprint);

         return true;
     });
 }


 // ================================
 // Render Applications
 // ================================

 async function renderApplications() {
     try {
         let applications = await getApplications();

         // Clean existing duplicates
         const cleanedApplications = removeDuplicates(applications);

         // Save cleaned data if duplicates were removed
         if (cleanedApplications.length !== applications.length) {
             await saveApplications(cleanedApplications);
             applications = cleanedApplications;
         }

         // Clear list before rendering
         applicationsList.innerHTML = "";

         // Empty state
         if (applications.length === 0) {
             applicationsList.innerHTML = `
                 <p class="empty-state">
                     No applications yet.
                 </p>
             `;
         }

         // Create cards
         applications.forEach(application => {
             const card = document.createElement("div");
             card.className = "application-card";

             const safeLink = getSafeURL(application.jobLink);

             card.innerHTML = `
                 <h3>${escapeHTML(application.company)}</h3>

                 <p>
                     <strong>Role:</strong>
                     ${escapeHTML(application.role)}
                 </p>

                 <p>
                     <strong>Status:</strong>
                     <span class="status">
                         ${escapeHTML(application.status || "Saved")}
                     </span>
                 </p>

                 <p>
                     <strong>Deadline:</strong>
                     ${escapeHTML(application.deadline || "Not specified")}
                 </p>

                 ${
                     safeLink
                         ? `<p>
                              <strong>Job Link:</strong>
                              <a href="${escapeHTML(safeLink)}" target="_blank">
                                  View Job
                              </a>
                            </p>`
                         : ""
                 }

                 <button type="button" class="edit-btn" data-id="${escapeHTML(application.id)}">
                     Edit
                 </button>

                 <button type="button" class="delete-btn" data-id="${escapeHTML(application.id)}">
                     Delete
                 </button>
             `;

             applicationsList.appendChild(card);
         });

         // Update statistics
         updateStats(applications);

     } catch (error) {
         console.error("Render error:", error);
     }
 }


 // ================================
 // Dashboard Statistics
 // ================================

 function updateStats(applications) {
     totalCount.textContent = applications.length;

     const applied = applications.filter(
         application =>
             (application.status || "").toLowerCase() === "applied"
     );

     const interviews = applications.filter(
         application =>
             (application.status || "").toLowerCase().includes("interview")
     );

     appliedCount.textContent = applied.length;
     interviewCount.textContent = interviews.length;
 }


 // ================================
 // Escape HTML
 // ================================

 function escapeHTML(value) {
     return String(value ?? "")
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
 }


 // ================================
 // Safe Job Link
 // ================================

 function getSafeURL(url) {
     url = String(url || "").trim();

     if (!url) return "";

     if (!/^https?:\/\//i.test(url)) {
         url = "https://" + url;
     }

     try {
         const parsedURL = new URL(url);

         if (parsedURL.protocol === "http:" || parsedURL.protocol === "https:") {
             return parsedURL.href;
         }

         return "";
     } catch {
         return "";
     }
 }


 // ================================
 // Load Applications on Startup
 // ================================

 renderApplications();

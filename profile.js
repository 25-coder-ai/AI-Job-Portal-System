document.getElementById("saveProfileBtn").addEventListener("click", async (e) => {
    e.preventDefault();

    const user = JSON.parse(localStorage.getItem("user"));
    if (!user) {
        alert("User not logged in!");
        return;
    }

    const formData = new FormData();
    formData.append("user_id", user.id);
    formData.append("full_name", document.getElementById("full_name").value);
    formData.append("age", document.getElementById("age").value);
    formData.append("experience", document.getElementById("experience").value);

    // Collect roles
    const selectedRoles = Array.from(document.querySelectorAll('input[name="roles"]:checked'))
        .map(input => input.value);
    // Append each role individually for pg-promise/node-postgres array handling if needed, 
    // or the backend can handle it.
    selectedRoles.forEach(role => formData.append("roles[]", role));

    // Collect skills from chips
    const skills = Array.from(document.querySelectorAll("#skill-chips-container .skill-chip"))
        .map(chip => chip.textContent.replace("×", "").trim());
    skills.forEach(skill => formData.append("skills[]", skill));

    // Collect resume file
    const fileInput = document.getElementById("file-upload");
    if (fileInput.files.length > 0) {
        formData.append("resume", fileInput.files[0]);
    }

    try {
        const res = await fetch("http://localhost:5000/save-profile", {
            method: "POST",
            body: formData
        });

        const data = await res.json();
        if (res.ok) {
            alert("✅ Profile saved successfully!");
            console.log(data);
        } else {
            alert("❌ Error: " + (data.message || "Something went wrong"));
        }
    } catch (err) {
        console.error("Fetch Error:", err);
        alert("❌ Server error");
    }
});
import { openModal, closeModal } from "../../components/modal/modal.js";
import { toast } from "../../components/toast/toast.js";
import { request } from "../../js/api/client.js";
import { store } from "../../js/state.js";
import { escapeHtml } from "../../js/utils/helpers.js";

function planRow(plan = {}) {
  return `
    <section class="membership-editor-card"
             data-plan-id="${plan.id || ""}">

      <div class="membership-editor-heading">

        <h3>
          ${plan.id ? "Edit Membership" : "New Membership"}
        </h3>

        ${
          !plan.id
            ? `
          <button type="button"
                  class="btn"
                  data-remove-plan>
            Remove
          </button>
        `
            : ""
        }

      </div>

      <div class="form-grid">

        <div class="field full">

          <label>Plan Name *</label>

          <input name="name"
                 required
                 maxlength="100"
                 placeholder="Starter Membership"
                 value="${escapeHtml(plan.name || "")}">

        </div>

        <div class="field">

          <label>Price (₹) *</label>

          <input type="number"
                 name="price"
                 required
                 min="0.01"
                 step="0.01"
                 value="${(plan.priceMinor || 29900) / 100}">

        </div>

        <div class="field">

          <label>Duration (Days) *</label>

          <input name="durationDays"
                 type="number"
                 min="1"
                 max="365"
                 required
                 value="${plan.durationDays || 30}">

        </div>

        <div class="field full">

          <label>Description</label>

          <textarea name="description"
                    rows="3"
                    maxlength="1000">${escapeHtml(plan.description || "")}</textarea>

        </div>

        <div class="field full">

          <label>Membership Benefits</label>

          <textarea name="features"
                    rows="4"
                    placeholder="Enter one benefit per line">${escapeHtml((plan.features || []).join("\n"))}</textarea>

        </div>

        <div class="field full">

          <label>Content Access</label>

          <label class="membership-check">

            <input type="checkbox"
                   name="accessImages"
                   ${plan.accessImages !== false ? "checked" : ""}>

            Premium Images

          </label>

          <label class="membership-check">

            <input type="checkbox"
                   name="accessVideos"
                   ${plan.accessVideos !== false ? "checked" : ""}>

            Premium Videos

          </label>

          <label class="membership-check">

            <input type="checkbox"
                   name="accessAlbums"
                   ${plan.accessAlbums !== false ? "checked" : ""}>

            Premium Albums

          </label>

          <label class="membership-check">

            <input type="checkbox"
                   name="featured"
                   ${plan.featured ? "checked" : ""}>

            Featured Membership

          </label>

        </div>

        <div class="field full">

          <label>Status</label>

          <select name="active">

            <option value="true"
              ${plan.active !== false ? "selected" : ""}>
              Active
            </option>

            <option value="false"
              ${plan.active === false ? "selected" : ""}>
              Inactive
            </option>

          </select>

        </div>

      </div>

    </section>
  `;
}

export async function openMembershipEditor(creator, onSaved) {
  if (!creator) {
    return toast("Model not found.", "error");
  }

  try {
    const path = `/admin/creators/${creator.id}/plans`;

    const plans = await request(path);

    openModal(
      `${escapeHtml(creator.name)} Memberships`,

      `
        <form id="membership-editor-form">

          <div id="membership-plan-list">

            ${plans.map(planRow).join("")}

          </div>

          <div class="membership-editor-actions">

            <button type="button"
                    class="btn"
                    data-new-plan>

              + Add Membership

            </button>

            <button type="submit"
                    class="btn btn-primary">

              Save Memberships

            </button>

          </div>

        </form>
      `,
    );

    const form = document.querySelector("#membership-editor-form");

    form.addEventListener("click", (event) => {
      const add = event.target.closest("[data-new-plan]");

      const remove = event.target.closest("[data-remove-plan]");

      if (add) {
        event.stopPropagation();

        form.querySelector("#membership-plan-list").insertAdjacentHTML("beforeend", planRow());
      }

      if (remove) {
        event.stopPropagation();

        remove.closest("[data-plan-id]")?.remove();
      }
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      event.stopPropagation();

      const button = form.querySelector('button[type="submit"]');

      button.disabled = true;

      try {
        const payload = [...form.querySelectorAll("[data-plan-id]")].map((row) => {
          const field = (name) => row.querySelector(`[name="${name}"]`);

          return {
            id: row.dataset.planId || undefined,

            name: field("name").value,

            description: field("description").value,

            priceMinor: Math.round(Number(field("price").value) * 100),

            durationDays: Number(field("durationDays").value),

            features: field("features")
              .value.split("\n")
              .map((value) => value.trim())
              .filter(Boolean),

            accessImages: field("accessImages").checked,

            accessVideos: field("accessVideos").checked,

            accessAlbums: field("accessAlbums").checked,

            featured: field("featured").checked,

            active: field("active").value === "true",
          };
        });

        await request(path, {
          method: "PUT",
          body: { plans: payload },
        });

        await store.hydrate();

        closeModal();

        onSaved?.();

        toast(store.get().offline ? "Saved. Refresh to reload memberships." : "Memberships saved successfully.");
      } catch (error) {
        toast(error.message, "error");
      } finally {
        button.disabled = false;
      }
    });
  } catch (error) {
    toast(error.message, "error");
  }
}

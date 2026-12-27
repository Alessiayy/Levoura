export const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
export const byId=(list,id)=>list.find(item=>item.id===id);
export const publishedVideos=state=>state.videos.filter(video=>video.status==='published'&&byId(state.creators,video.creatorId));

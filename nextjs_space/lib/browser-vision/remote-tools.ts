/** One client-safe capability declaration for the shared isolated-browser adapter. */
export const REMOTE_ACTIONS = ['look_at_screen','inspect_page','navigate_browser','open_tab','switch_tab','close_tab','hover_element','click_element','type_text','select_option','scroll_page','verify_action','screenshot','zoom','click','double_click','right_click','middle_click','move_mouse','drag','press_key','scroll','wait','back','forward','get_page_state','done','ask_user'] as const;
export const remoteBrowserSkill = {
  id: 'isolated-chromium-browser',
  tools: ['open_browser','close_browser',...REMOTE_ACTIONS],
  unavailable: ['upload_file','download_file','credential_login','desktop_control'],
  approvalTools: ['click_element','type_text','select_option','close_tab'],
  instructions: 'Opens automatically from chat when the member gives a public https:// address (page_task with url), or from Shared browser tools in AI Workspace. Each session has isolated cookies, approved HTTPS destinations, expiring exact-action approvals, private live previews and a 25-step limit. Team agents follow routine public research destinations automatically; other agents require approval for new domains. Login challenges pause; credentials and file transfers are not supported. Never imply a task ran just because the browser opened.',
};
